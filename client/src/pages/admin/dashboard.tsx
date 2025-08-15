import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Device, Staff, Announcement } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import {
  Loader2,
  Shield,
  ShieldOff,
  CheckCircle2,
  XCircle,
  Play,
  UserPlus,
  Trash2,
} from "lucide-react";
import { clearIndexedDB } from "@/lib/indexedDb";

export default function AdminDashboard() {
  const { toast } = useToast();
  const [newDeviceLabel, setNewDeviceLabel] = useState("");
  const [newStaffId, setNewStaffId] = useState("");
  const [newStaffName, setNewStaffName] = useState("");
  const { logoutMutation } = useAuth();

  const clearDatabase = async () => {
    try {
      await clearIndexedDB();
      toast({
        title: "Database cleared",
        description: "All device enrollments have been cleared",
      });
    } catch (error) {
      console.error("Failed to clear database:", error);
      toast({
        title: "Error",
        description: "Failed to clear database",
        variant: "destructive",
      });
    }
  };

  const { data: devices, isLoading: isLoadingDevices } = useQuery<Device[]>({
    queryKey: ["/api/admin/devices"],
  });

  const { data: staffList, isLoading: isLoadingStaff } = useQuery<Staff[]>({
    queryKey: ["/api/admin/staff"],
  });

  const { data: announcements, isLoading: isLoadingAnnouncements } = useQuery<Announcement[]>({
    queryKey: ["/api/admin/announcements"],
  });

  const createDeviceMutation = useMutation({
    mutationFn: async (label: string) => {
      const res = await apiRequest("POST", "/api/admin/devices", { label });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/devices"] });
      setNewDeviceLabel("");
      toast({
        title: "Device created",
        description: "New device has been registered successfully",
      });
    },
  });

  const createStaffMutation = useMutation({
    mutationFn: async (data: { staffId: string; name: string }) => {
      const res = await apiRequest("POST", "/api/admin/staff", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
      setNewStaffId("");
      setNewStaffName("");
      toast({
        title: "Staff registered",
        description: "New staff member has been registered successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const revokeDeviceMutation = useMutation({
    mutationFn: async (deviceId: number) => {
      await apiRequest("POST", `/api/admin/devices/${deviceId}/revoke`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/devices"] });
      toast({
        title: "Device revoked",
        description: "The device has been revoked successfully",
      });
    },
  });

  const approveAnnouncementMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/admin/announcements/${id}/approve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
      toast({
        title: "Announcement approved",
        description: "The announcement has been approved and audio has been generated",
      });
    },
  });

  const rejectAnnouncementMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/admin/announcements/${id}/reject`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
      toast({
        title: "Announcement rejected",
        description: "The announcement has been rejected",
      });
    },
  });

  if (isLoadingDevices || isLoadingStaff || isLoadingAnnouncements) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 w-full sm:w-auto">
          <Button
            variant="destructive"
            onClick={clearDatabase}
            className="w-full sm:w-auto"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Clear Device Enrollments
          </Button>
          <Button 
            variant="outline" 
            onClick={() => logoutMutation.mutate()}
            className="w-full sm:w-auto"
          >
            Logout
          </Button>
        </div>
      </div>

      {/* Staff Registration */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Register New Staff</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <Input
              placeholder="Last 6 Digits of Staff ID"
              value={newStaffId}
              onChange={(e) => setNewStaffId(e.target.value)}
              maxLength={6}
              className="w-full"
            />
            <Input
              placeholder="Staff Name"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              className="w-full"
            />
            <Button
              onClick={() => createStaffMutation.mutate({ staffId: newStaffId, name: newStaffName })}
              disabled={!newStaffId || !newStaffName || createStaffMutation.isPending}
              className="w-full sm:w-auto whitespace-nowrap"
            >
              {createStaffMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <UserPlus className="h-4 w-4 mr-2" />
              )}
              Register Staff
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Device Registration */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Register New Device</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <Input
              placeholder="Device Label (e.g., Gate 4 iPad)"
              value={newDeviceLabel}
              onChange={(e) => setNewDeviceLabel(e.target.value)}
              className="w-full"
            />
            <Button
              onClick={() => createDeviceMutation.mutate(newDeviceLabel)}
              disabled={!newDeviceLabel || createDeviceMutation.isPending}
              className="w-full sm:w-auto whitespace-nowrap"
            >
              {createDeviceMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Shield className="h-4 w-4 mr-2" />
              )}
              Generate Code
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Registered Staff */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Registered Staff</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {staffList?.map((staff) => (
              <div
                key={staff.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-2"
              >
                <div>
                  <h3 className="font-medium">{staff.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    Staff ID: {staff.staffId}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Registered Devices */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Registered Devices</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {devices?.map((device) => (
              <div
                key={device.id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border rounded-lg gap-4"
              >
                <div>
                  <h3 className="font-medium">{device.label}</h3>
                  <p className="text-sm text-muted-foreground">
                    Status: {device.status}
                    {device.deviceCode && (
                      <span className="block sm:inline mt-1 sm:mt-0 sm:ml-2 font-mono bg-muted px-2 py-1 rounded">
                        Code: {device.deviceCode}
                      </span>
                    )}
                  </p>
                </div>
                {device.status === "active" && (
                  <Button
                    variant="destructive"
                    onClick={() => revokeDeviceMutation.mutate(device.id)}
                    disabled={revokeDeviceMutation.isPending}
                    className="w-full sm:w-auto"
                  >
                    {revokeDeviceMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <ShieldOff className="h-4 w-4 mr-2" />
                    )}
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Announcements */}
      <Card>
        <CardHeader>
          <CardTitle>Announcements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {announcements?.map((announcement) => (
              <div
                key={announcement.id}
                className="p-4 border rounded-lg"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-2">
                  <div className="w-full">
                    <p className="text-sm text-muted-foreground">
                      Staff ID: {announcement.staffId}
                      <span className="mx-2">•</span>
                      {new Date(announcement.timestamp).toLocaleString()}
                    </p>
                    <p className="mt-2">{announcement.message}</p>
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    {announcement.status === 'pending' && (
                      <>
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => approveAnnouncementMutation.mutate(announcement.id)}
                          disabled={approveAnnouncementMutation.isPending}
                          className="flex-1 sm:flex-none"
                        >
                          {approveAnnouncementMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 mr-2" />
                          )}
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => rejectAnnouncementMutation.mutate(announcement.id)}
                          disabled={rejectAnnouncementMutation.isPending}
                          className="flex-1 sm:flex-none"
                        >
                          {rejectAnnouncementMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : (
                            <XCircle className="h-4 w-4 mr-2" />
                          )}
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {announcement.audioUrl && (
                  <div className="mt-4 bg-muted p-4 rounded-lg">
                    <p className="text-sm font-medium mb-2">Generated Audio</p>
                    <audio controls src={announcement.audioUrl} className="w-full" />
                  </div>
                )}
                <div className="mt-2">
                  <span className={`text-sm px-2 py-1 rounded ${
                    announcement.status === 'approved'
                      ? 'bg-green-100 text-green-800'
                      : announcement.status === 'rejected'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {announcement.status.charAt(0).toUpperCase() + announcement.status.slice(1)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}