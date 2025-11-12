import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Servir les fichiers statiques du frontend
app.use(express.static(path.join(__dirname, "../frontend")));

// S3 Client
const s3 = new S3Client({ region: process.env.AWS_REGION });

// Fonction pour générer une URL présignée
export async function getPresignedPut({ key, contentType }) {
  const cmd = new PutObjectCommand({
    Bucket: process.env.BUCKET,
    Key: key,
    ContentType: contentType,
    // Server-side encryption (optionnel)
    // Note: Si activé, le header x-amz-server-side-encryption doit être envoyé dans le PUT
    // ServerSideEncryption: "AES256",
  });
  return await getSignedUrl(s3, cmd, { expiresIn: 900 }); // 15 min
}

// Route API de santé/statut
app.get("/api/status", (req, res) => {
  res.json({ 
    message: "API S3 Upload - Serveur actif",
    endpoints: {
      "POST /api/presigned-url": "Génère une URL présignée pour l'upload S3"
    }
  });
});

// Endpoint pour obtenir une URL présignée
app.post("/api/presigned-url", async (req, res) => {
  try {
    const { key, contentType } = req.body;

    if (!key || !contentType) {
      return res.status(400).json({ 
        error: "Les paramètres 'key' et 'contentType' sont requis" 
      });
    }

    const url = await getPresignedPut({ key, contentType });
    
    res.json({ url });
  } catch (error) {
    console.error("Erreur lors de la génération de l'URL présignée:", error);
    res.status(500).json({ 
      error: "Erreur lors de la génération de l'URL présignée",
      message: error.message 
    });
  }
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
  console.log(`AWS Region: ${process.env.AWS_REGION || "non défini"}`);
  console.log(`S3 Bucket: ${process.env.BUCKET || "non défini"}`);
});

