import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { randomBytes } from "crypto";
import { subtle } from "crypto";

// Add helper function for text processing
function processAnnouncementText(text: string): string {
  // Match common flight number patterns (e.g., SQ123, AA1234)
  return text.replace(/([A-Z]{2})(\d+)/g, (match, airline, numbers) => {
    const airlineSpelled = airline.split('').join('-');
    const numbersSpelled = numbers.split('').join('-');
    return `${airlineSpelled}-${numbersSpelled}`;
  });
}

async function generateAudioFromText(text: string): Promise<string> {
  const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
  const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID;

  try {
    // Process the text to handle flight numbers
    const processedText = processAnnouncementText(text);
    console.log('Processing announcement:', { original: text, processed: processedText });

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
      {
        method: 'POST',
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': ELEVENLABS_API_KEY!
        },
        body: JSON.stringify({
          text: processedText,
          model_id: 'eleven_monolingual_v1',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.5
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`ElevenLabs API error: ${response.statusText}`);
    }

    const audioBlob = await response.blob();
    const audioBuffer = await audioBlob.arrayBuffer();
    const base64Audio = Buffer.from(audioBuffer).toString('base64');
    return `data:audio/mpeg;base64,${base64Audio}`;
  } catch (error) {
    console.error('Error generating audio:', error);
    throw error;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  setupAuth(app);

  // Staff management
  app.get("/api/admin/staff", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const staff = await storage.listStaff();
    res.json(staff);
  });

  app.post("/api/admin/staff", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { staffId, name } = req.body;

    const existingStaff = await storage.getStaffByStaffId(staffId);
    if (existingStaff) {
      return res.status(400).send("Staff ID already exists");
    }

    const staff = await storage.createStaff({ staffId, name });
    res.json(staff);
  });

  // Add this route after the existing staff routes
  app.get("/api/staff/verify", async (req, res) => {
    const staffId = req.query.staffId as string;
    const deviceId = req.query.deviceId as string;
    console.log('Verifying staff ID:', staffId);

    // First verify that device exists and is active
    if (deviceId) {
      const device = await storage.getDevice(parseInt(deviceId));
      if (!device || device.status !== "active") {
        console.log('Device verification failed:', { deviceId, status: device?.status });
        return res.status(400).send("Device not properly enrolled");
      }
    }

    const staff = await storage.getStaffByStaffId(staffId);
    console.log('Staff verification result:', { found: !!staff, staffId });

    if (!staff) {
      return res.status(400).send("Invalid staff ID");
    }

    res.sendStatus(200);
  });

  // Admin device management
  app.get("/api/admin/devices", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const devices = await storage.listDevices();
    res.json(devices);
  });

  app.post("/api/admin/devices", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const deviceCode = randomBytes(4).toString("hex").toUpperCase();
    const device = await storage.createDevice({
      label: req.body.label,
      deviceCode,
      status: "pending",
    });
    res.json(device);
  });

  app.post("/api/admin/devices/:id/revoke", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const device = await storage.updateDevice(parseInt(req.params.id), {
      status: "revoked",
    });
    res.json(device);
  });

  // Announcement management
  app.get("/api/admin/announcements", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const announcements = await storage.listAnnouncements();
    res.json(announcements);
  });

  app.post("/api/admin/announcements/:id/approve", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const id = parseInt(req.params.id);
    const announcement = await storage.getAnnouncement(id);

    if (!announcement) {
      return res.status(404).send("Announcement not found");
    }

    try {
      // Generate audio from the announcement text
      const audioUrl = await generateAudioFromText(announcement.message);

      // Update the announcement with approval and audio URL
      const updatedAnnouncement = await storage.updateAnnouncement(id, {
        status: 'approved',
        audioUrl
      });

      res.json(updatedAnnouncement);
    } catch (error) {
      console.error('Error approving announcement:', error);
      res.status(500).send("Failed to generate audio for announcement");
    }
  });

  app.post("/api/admin/announcements/:id/reject", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const id = parseInt(req.params.id);
    const announcement = await storage.getAnnouncement(id);

    if (!announcement) {
      return res.status(404).send("Announcement not found");
    }

    const updatedAnnouncement = await storage.updateAnnouncement(id, {
      status: 'rejected'
    });

    res.json(updatedAnnouncement);
  });

  // Staff device enrollment and announcements
  app.post("/api/staff/enroll", async (req, res) => {
    const { deviceCode, staffId, publicKey } = req.body;
    console.log('Enrollment request received:', { deviceCode, staffId });

    const device = await storage.getDeviceByCode(deviceCode);

    if (!device) {
      console.log('Device not found:', deviceCode);
      return res.status(400).send("Invalid device code");
    }

    if (device.status !== "pending") {
      console.log('Invalid device status:', device.status);
      return res.status(400).send(`Device is ${device.status}. Only pending devices can be enrolled.`);
    }

    // Verify staff ID exists
    const staff = await storage.getStaffByStaffId(staffId);
    if (!staff) {
      console.log('Staff not found:', staffId);
      return res.status(400).send("Invalid staff ID");
    }

    console.log('Enrollment validated, updating device:', device.id);

    // Store the public key and activate the device
    const updatedDevice = await storage.updateDevice(device.id, {
      publicKey: JSON.stringify(publicKey),
      status: "active",
      deviceCode: null, // Clear the one-time code
    });

    console.log('Device enrolled successfully:', updatedDevice.id);
    res.json(updatedDevice);
  });

  const challenges = new Map<number, { nonce: string; timestamp: number }>();

  app.get("/api/staff/challenge", async (req, res) => {
    const deviceId = parseInt(req.query.deviceId as string);
    const device = await storage.getDevice(deviceId);

    if (!device || device.status !== "active") {
      return res.status(400).send("Invalid or inactive device");
    }

    const nonce = randomBytes(16).toString("base64");
    challenges.set(deviceId, {
      nonce,
      timestamp: Date.now()
    });

    console.log("Generated challenge:", {
      deviceId,
      nonce,
      timestamp: new Date().toISOString()
    });

    res.json({ challenge: nonce });
  });

  app.post("/api/staff/announcements", async (req, res) => {
    const { deviceId, staffId, message, signature, challenge } = req.body;
    const device = await storage.getDevice(deviceId);

    if (!device || device.status !== "active") {
      return res.status(400).send("Invalid or inactive device");
    }

    const storedChallenge = challenges.get(deviceId);
    if (!storedChallenge ||
      storedChallenge.nonce !== challenge ||
      Date.now() - storedChallenge.timestamp > 300000) {
      return res.status(400).send("Invalid or expired challenge");
    }

    // Verify signature
    try {
      const publicKey = JSON.parse(device.publicKey!);

      console.log("Verifying signature with:", {
        signatureLength: Buffer.from(signature, "base64").length,
        challengeLength: Buffer.from(storedChallenge.nonce, "utf-8").length,
        challenge: storedChallenge.nonce,
        publicKeyAlg: publicKey.alg,
        publicKeyKty: publicKey.kty,
      });

      // Import the public key
      const key = await subtle.importKey(
        "jwk",
        publicKey,
        {
          name: "RSASSA-PKCS1-v1_5",
          hash: { name: "SHA-256" },
        },
        true,
        ["verify"]
      );

      const isValid = await subtle.verify(
        "RSASSA-PKCS1-v1_5",
        key,
        Buffer.from(signature, "base64"),
        Buffer.from(storedChallenge.nonce, "utf-8")
      );

      if (!isValid) {
        console.error("Signature verification failed");
        return res.status(400).send("Invalid signature");
      }
    } catch (err) {
      console.error("Signature verification error:", err);
      return res.status(400).send("Signature verification failed");
    }

    challenges.delete(deviceId); // Remove used challenge

    const announcement = await storage.createAnnouncement({
      deviceId,
      staffId,
      message,
      timestamp: new Date(),
    });

    res.json(announcement);
  });

  app.get("/api/announcements", async (_req, res) => {
    const announcements = await storage.listAnnouncements();
    res.json(announcements);
  });

  const httpServer = createServer(app);
  return httpServer;
}