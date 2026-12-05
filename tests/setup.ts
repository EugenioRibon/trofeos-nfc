import "dotenv/config";

// Las pruebas usan siempre la base de datos de pruebas, nunca la de desarrollo.
const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) throw new Error("Falta DATABASE_URL_TEST en .env");
process.env.DATABASE_URL = testUrl;
