import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";

export default function StaffEnroll() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [deviceCode, setDeviceCode] = useState("");
  const [staffId, setStaffId] = useState("");

  // Check if already enrolled
  useEffect(() => {
    const request = indexedDB.open("AnnouncementSystem", 1);

    request.onerror = () => {
      console.error("IndexedDB error:", request.error);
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
              setLocation("/staff/announcements");
            }
          };
        } catch (error) {
          console.error("Failed to check enrollment:", error);
        }
      }
    };
  }, [setLocation]);

  const enrollMutation = useMutation({
    mutationFn: async () => {
      console.log('Starting device enrollment with:', { deviceCode, staffId });

      // Generate key pair
      const keyPair = await crypto.subtle.generateKey(
        {
          name: "RSASSA-PKCS1-v1_5",
          modulusLength: 2048,
          publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
          hash: { name: "SHA-256" },
        },
        true,
        ["sign", "verify"]
      );

      // Export public key as JWK
      const publicKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);

      console.log("Generated keypair and attempting enrollment");

      // Submit enrollment request
      const res = await apiRequest("POST", "/api/staff/enroll", {
        deviceCode,
        staffId,
        publicKey: publicKeyJwk,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText);
      }

      const device = await res.json();
      console.log("Device enrolled successfully:", device);

      // Store private key and device info in IndexedDB
      const request = indexedDB.open("AnnouncementSystem", 1);

      return new Promise((resolve, reject) => {
        request.onerror = () => {
          console.error("IndexedDB error during storage:", request.error);
          reject(request.error);
        };

        request.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains("keys")) {
            db.createObjectStore("keys", { keyPath: "id" });
          }
        };

        request.onsuccess = () => {
          const db = request.result;
          try {
            const transaction = db.transaction(["keys"], "readwrite");
            const store = transaction.objectStore("keys");
            const deviceInfo = {
              id: device.id,
              key: keyPair.privateKey,
              staffId: staffId,
            };
            console.log("Storing device info in IndexedDB:", { id: device.id, staffId });

            const storeRequest = store.add(deviceInfo);
            storeRequest.onsuccess = () => resolve(device);
            storeRequest.onerror = () => {
              console.error("Failed to store device info:", storeRequest.error);
              reject(storeRequest.error);
            };
          } catch (error) {
            console.error("Transaction error:", error);
            reject(error);
          }
        };
      });
    },
    onSuccess: () => {
      toast({
        title: "Device enrolled",
        description: "You can now submit announcements",
      });
      setLocation("/staff/announcements");
    },
    onError: (error: Error) => {
      console.error("Enrollment failed:", error);
      toast({
        title: "Enrollment failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <div className="container mx-auto p-6 flex items-center justify-center min-h-screen">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Enroll Device</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <label htmlFor="deviceCode">Device Code</label>
              <Input
                id="deviceCode"
                placeholder="Enter the device code provided by admin"
                value={deviceCode}
                onChange={(e) => setDeviceCode(e.target.value.toUpperCase())}
                maxLength={8}
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="staffId">Last 6 Digits of Staff ID</label>
              <Input
                id="staffId"
                placeholder="Enter last 6 digits of your staff ID"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                maxLength={6}
              />
            </div>
            <Button
              onClick={() => enrollMutation.mutate()}
              disabled={!deviceCode || !staffId || enrollMutation.isPending}
            >
              {enrollMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Enroll Device
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}