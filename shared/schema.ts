import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const staff = pgTable("staff", {
  id: serial("id").primaryKey(),
  staffId: text("staff_id").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const devices = pgTable("devices", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  deviceCode: text("device_code"),
  publicKey: text("public_key"),
  status: text("status").notNull().default('pending'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  staffId: text("staff_id").notNull(),
  deviceId: serial("device_id").references(() => devices.id),
  message: text("message").notNull(),
  status: text("status").notNull().default('pending'), // pending, approved, rejected
  audioUrl: text("audio_url"), // URL to the generated audio file
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const insertAdminSchema = createInsertSchema(admins);
export const insertStaffSchema = createInsertSchema(staff);
export const insertDeviceSchema = createInsertSchema(devices);
export const insertAnnouncementSchema = createInsertSchema(announcements);

export type Admin = typeof admins.$inferSelect;
export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type Staff = typeof staff.$inferSelect;
export type InsertStaff = z.infer<typeof insertStaffSchema>;
export type Device = typeof devices.$inferSelect;
export type InsertDevice = z.infer<typeof insertDeviceSchema>;
export type Announcement = typeof announcements.$inferSelect;
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;