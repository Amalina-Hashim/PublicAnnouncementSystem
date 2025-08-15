import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { Loader2, Send } from "lucide-react";

export default function StaffAnnouncements() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [message, setMessage] = useState("");
  const [deviceId, setDeviceId] = useState<number | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [tempStaffId, setTempStaffId] = useState("");
  const [isEnrolled, setIsEnrolled] = useState(false);

  // Check for device info in IndexedDB
  useEffect(() => {
    const request = indexedDB.open("AnnouncementSystem", 1);

    request.onerror = () => {
      console.error("IndexedDB error:", request.error);
      setIsEnrolled(false);
      setDeviceId(null);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains("keys")) {
        db.createObjectStore("keys", { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      if (db.objectStoreNames.contains("keys")) {
        try {
          const transaction = db.transaction(["keys"], "readonly");
          const store = transaction.objectStore("keys");
          const getAllRequest = store.getAll();

          getAllRequest.onsuccess = () => {
            if (getAllRequest.result.length > 0) {
              const result = getAllRequest.result[0];
              setDeviceId(result.id);
              setIsEnrolled(true);
            } else {
              setIsEnrolled(false);
              setDeviceId(null);
            }
          };
        } catch (error) {
          console.error("Failed to check enrollment:", error);
          setIsEnrolled(false);
          setDeviceId(null);
        }
      } else {
        setIsEnrolled(false);
        setDeviceId(null);
      }
    };
  }, []);

  const { data: announcements, isLoading: isLoadingAnnouncements } = useQuery({
    queryKey: ["/api/announcements"],
    enabled: !!deviceId && !!staffId,
  });

  const verifyStaffMutation = useMutation({
    mutationFn: async (staffId: string) => {
      if (!isEnrolled || !deviceId) {
        throw new Error("Device not enrolled");
      }

      console.log('Attempting to verify staff ID:', staffId);
      const res = await apiRequest("GET", `/api/staff/verify?staffId=${staffId}&deviceId=${deviceId}`);
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText);
      }
      return staffId;
    },
    onSuccess: (verifiedStaffId) => {
      setStaffId(verifiedStaffId);
      toast({
        title: "Staff ID verified",
        description: "You can now submit announcements",
      });
    },
    onError: (error: Error) => {
      console.error('Staff verification failed:', error);
      if (error.message.includes("Device not properly enrolled") || error.message === "Device not enrolled") {
        setIsEnrolled(false);
        setDeviceId(null);
        toast({
          title: "Device not enrolled",
          description: "Please enroll your device before verifying staff ID",
          variant: "destructive",
        });
        setLocation("/staff/enroll");
      } else {
        toast({
          title: "Verification failed",
          description: error.message,
          variant: "destructive",
        });
      }
    },
  });

  const submitAnnouncementMutation = useMutation({
    mutationFn: async () => {
      if (!deviceId || !staffId) {
        throw new Error("Device not properly enrolled or staff ID not verified");
      }

      // Get challenge
      const challengeRes = await apiRequest(
        "GET",
        `/api/staff/challenge?deviceId=${deviceId}`
      );
      const { challenge } = await challengeRes.json();

      // Get private key from IndexedDB
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("AnnouncementSystem", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });

      const privateKey = await new Promise<CryptoKey>((resolve, reject) => {
        const transaction = db.transaction(["keys"], "readonly");
        const store = transaction.objectStore("keys");
        const request = store.get(deviceId);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result.key);
      });

      // Sign challenge using Web Crypto API
      const signatureBuffer = await crypto.subtle.sign(
        "RSASSA-PKCS1-v1_5",
        privateKey,
        new TextEncoder().encode(challenge)
      );

      // Convert signature to base64
      const signature = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));

      // Submit announcement
      const res = await apiRequest("POST", "/api/staff/announcements", {
        deviceId,
        staffId,
        message,
        challenge,
        signature,
      });

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      setMessage("");
      toast({
        title: "Announcement submitted",
        description: "Your announcement has been sent for approval",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to submit announcement",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // If device is not enrolled, show message with enroll option
  if (!isEnrolled) {
    return (
      <div className="container mx-auto p-6 flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Device Not Enrolled</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4">This device is not enrolled in the system. You need to enroll your device before submitting announcements.</p>
            <Button onClick={() => setLocation("/staff/enroll")}>
              Enroll Device
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Always show staff ID input if not verified for this session
  if (!staffId) {
    return (
      <div className="container mx-auto p-6 flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Enter Staff ID</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <label htmlFor="staffId">Last 6 Digits of Staff ID</label>
                <Input
                  id="staffId"
                  placeholder="Enter last 6 digits of your staff ID"
                  value={tempStaffId}
                  onChange={(e) => setTempStaffId(e.target.value)}
                  maxLength={6}
                />
              </div>
              <Button
                onClick={() => verifyStaffMutation.mutate(tempStaffId)}
                disabled={!tempStaffId || verifyStaffMutation.isPending}
              >
                {verifyStaffMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Continue
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoadingAnnouncements) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Staff Announcement Portal</h1>
        <p className="text-muted-foreground">
          Staff ID: {staffId} • Submit announcements for approval and monitor their status
        </p>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Submit New Announcement</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            <Textarea
              placeholder="Enter your announcement here"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
            <Button
              onClick={() => submitAnnouncementMutation.mutate()}
              disabled={!message || submitAnnouncementMutation.isPending}
            >
              {submitAnnouncementMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Submit Announcement
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your Announcements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {announcements?.map((announcement) => (
              <div
                key={announcement.id}
                className="p-4 border rounded-lg"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground mb-2">
                      {new Date(announcement.timestamp).toLocaleString()}
                    </p>
                    <p>{announcement.message}</p>
                  </div>
                  <span className={`ml-4 text-sm px-2 py-1 rounded ${
                    announcement.status === 'approved'
                      ? 'bg-green-100 text-green-800'
                      : announcement.status === 'rejected'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {announcement.status.charAt(0).toUpperCase() + announcement.status.slice(1)}
                  </span>
                </div>
                {announcement.audioUrl && (
                  <div className="mt-4 bg-muted p-4 rounded-lg">
                    <p className="text-sm font-medium mb-2">Generated Audio</p>
                    <audio controls src={announcement.audioUrl} className="w-full" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}