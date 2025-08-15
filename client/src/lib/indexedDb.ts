// Helper function to handle IndexedDB operations
export function initializeIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("AnnouncementSystem", 1);

    request.onerror = () => {
      console.error("IndexedDB error:", request.error);
      reject(request.error);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains("keys")) {
        db.createObjectStore("keys", { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };
  });
}

export async function clearIndexedDB(): Promise<void> {
  try {
    const db = await initializeIndexedDB();
    return new Promise((resolve, reject) => {
      try {
        if (!db.objectStoreNames.contains("keys")) {
          resolve();
          return;
        }

        const transaction = db.transaction(["keys"], "readwrite");
        const store = transaction.objectStore("keys");
        const request = store.clear();

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  } catch (error) {
    console.error("Failed to clear IndexedDB:", error);
    throw error;
  }
}

// Function to check if a device is enrolled
export async function checkDeviceEnrollment(): Promise<boolean> {
  try {
    const db = await initializeIndexedDB();

    return new Promise((resolve) => {
      if (!db.objectStoreNames.contains("keys")) {
        resolve(false);
        return;
      }

      const transaction = db.transaction(["keys"], "readonly");
      const store = transaction.objectStore("keys");
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result.length > 0);
      };

      request.onerror = () => {
        console.error("Error checking enrollment:", request.error);
        resolve(false);
      };
    });
  } catch (error) {
    console.error("Failed to check enrollment:", error);
    return false;
  }
}