import session from "express-session";
import createMemoryStore from "memorystore";
import { Admin, Device, Staff, Announcement, InsertAdmin, InsertDevice, InsertStaff, InsertAnnouncement } from "@shared/schema";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  sessionStore: session.Store;

  // Admin operations
  getAdmin(id: number): Promise<Admin | undefined>;
  getAdminByUsername(username: string): Promise<Admin | undefined>;
  createAdmin(admin: InsertAdmin): Promise<Admin>;

  // Staff operations
  getStaff(id: number): Promise<Staff | undefined>;
  getStaffByStaffId(staffId: string): Promise<Staff | undefined>;
  createStaff(staff: InsertStaff): Promise<Staff>;
  listStaff(): Promise<Staff[]>;

  // Device operations
  getDevice(id: number): Promise<Device | undefined>;
  getDeviceByCode(code: string): Promise<Device | undefined>;
  createDevice(device: InsertDevice): Promise<Device>;
  updateDevice(id: number, updates: Partial<Device>): Promise<Device>;
  listDevices(): Promise<Device[]>;

  // Announcement operations
  createAnnouncement(announcement: InsertAnnouncement): Promise<Announcement>;
  updateAnnouncement(id: number, updates: Partial<Announcement>): Promise<Announcement>;
  getAnnouncement(id: number): Promise<Announcement | undefined>;
  listAnnouncements(): Promise<Announcement[]>;
}

export class MemStorage implements IStorage {
  private admins: Map<number, Admin>;
  private staff: Map<number, Staff>;
  private devices: Map<number, Device>;
  private announcements: Map<number, Announcement>;
  private currentIds: { admin: number; staff: number; device: number; announcement: number };
  sessionStore: session.Store;

  constructor() {
    this.admins = new Map();
    this.staff = new Map();
    this.devices = new Map();
    this.announcements = new Map();
    this.currentIds = { admin: 1, staff: 1, device: 1, announcement: 1 };
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
  }

  async getAdmin(id: number): Promise<Admin | undefined> {
    return this.admins.get(id);
  }

  async getAdminByUsername(username: string): Promise<Admin | undefined> {
    return Array.from(this.admins.values()).find(
      (admin) => admin.username === username,
    );
  }

  async createAdmin(admin: InsertAdmin): Promise<Admin> {
    const id = this.currentIds.admin++;
    const newAdmin = { ...admin, id };
    this.admins.set(id, newAdmin);
    return newAdmin;
  }

  async getStaff(id: number): Promise<Staff | undefined> {
    return this.staff.get(id);
  }

  async getStaffByStaffId(staffId: string): Promise<Staff | undefined> {
    console.log('Looking up staff by ID:', staffId);
    const result = Array.from(this.staff.values()).find(
      (staff) => staff.staffId === staffId,
    );
    console.log('Staff lookup result:', { found: !!result, staffId });
    return result;
  }

  async createStaff(staff: InsertStaff): Promise<Staff> {
    const id = this.currentIds.staff++;
    const newStaff = { 
      ...staff, 
      id,
      createdAt: new Date(),
    };
    this.staff.set(id, newStaff);
    return newStaff;
  }

  async listStaff(): Promise<Staff[]> {
    return Array.from(this.staff.values());
  }

  async getDevice(id: number): Promise<Device | undefined> {
    return this.devices.get(id);
  }

  async getDeviceByCode(code: string): Promise<Device | undefined> {
    return Array.from(this.devices.values()).find(
      (device) => device.deviceCode === code,
    );
  }

  async createDevice(device: InsertDevice): Promise<Device> {
    const id = this.currentIds.device++;
    const newDevice = { 
      ...device, 
      id,
      deviceCode: device.deviceCode || null,
      publicKey: device.publicKey || null,
      status: device.status || 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.devices.set(id, newDevice);
    return newDevice;
  }

  async updateDevice(id: number, updates: Partial<Device>): Promise<Device> {
    const device = await this.getDevice(id);
    if (!device) throw new Error("Device not found");

    const updatedDevice = {
      ...device,
      ...updates,
      updatedAt: new Date()
    };
    this.devices.set(id, updatedDevice);
    return updatedDevice;
  }

  async listDevices(): Promise<Device[]> {
    return Array.from(this.devices.values());
  }

  async getAnnouncement(id: number): Promise<Announcement | undefined> {
    return this.announcements.get(id);
  }

  async createAnnouncement(announcement: InsertAnnouncement): Promise<Announcement> {
    const id = this.currentIds.announcement++;
    const newAnnouncement = { 
      ...announcement, 
      id,
      status: 'pending',
      audioUrl: null,
      timestamp: announcement.timestamp || new Date()
    };
    this.announcements.set(id, newAnnouncement);
    return newAnnouncement;
  }

  async updateAnnouncement(id: number, updates: Partial<Announcement>): Promise<Announcement> {
    const announcement = await this.getAnnouncement(id);
    if (!announcement) throw new Error("Announcement not found");

    const updatedAnnouncement = {
      ...announcement,
      ...updates,
    };
    this.announcements.set(id, updatedAnnouncement);
    return updatedAnnouncement;
  }

  async listAnnouncements(): Promise<Announcement[]> {
    return Array.from(this.announcements.values());
  }
}

export const storage = new MemStorage();