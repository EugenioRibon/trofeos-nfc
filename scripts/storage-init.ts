import "dotenv/config";
import { getEnv } from "@/lib/env";
import { getStorage } from "@/lib/storage";

// Crea el bucket y permite subidas directas desde el navegador (CORS) desde
// la URL de la aplicación y desde localhost.
const env = getEnv();
const origins = Array.from(new Set([env.APP_URL, "http://localhost:3000"]));
const storage = getStorage();
storage
  .ensureBucket()
  .then(() => storage.ensureCors(origins))
  .then(() => console.log(`Bucket listo. CORS: ${origins.join(", ")}`))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
