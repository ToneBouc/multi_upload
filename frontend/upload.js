// Configuration
const API_BASE_URL = "http://localhost:3000";

// Éléments DOM
const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const progressSection = document.getElementById("progressSection");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const fileList = document.getElementById("fileList");
const errorMessage = document.getElementById("errorMessage");

// État
let selectedFiles = [];

// Fonction pour obtenir une URL présignée depuis le backend
async function getPresignedUrl(key, contentType) {
  const response = await fetch(`${API_BASE_URL}/api/presigned-url`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ key, contentType }),
  });

  if (!response.ok) {
    throw new Error(`Erreur lors de la récupération de l'URL: ${response.status}`);
  }

  const data = await response.json();
  return data.url;
}

// Fonction d'upload avec retries exponentiels
async function uploadFileWithRetry(file, url, maxAttempts = 5) {
  let attempt = 0;
  
  for (;;) {
    try {
      // Extraire les headers de l'URL présignée si nécessaire
      // Ne pas envoyer de headers supplémentaires qui ne sont pas dans l'URL signée
      const res = await fetch(url, {
        method: "PUT",
        headers: { 
          "Content-Type": file.type || "application/octet-stream"
        },
        body: file,
      });
      
      if (!res.ok) {
        const errorText = await res.text().catch(() => res.statusText);
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }
      
      return; // Succès
    } catch (e) {
      attempt++;
      if (attempt > maxAttempts) {
        throw e;
      }
      // Retry exponentiel: 200ms, 400ms, 800ms, 1600ms, 3200ms
      await new Promise((r) => setTimeout(r, 2 ** attempt * 200));
    }
  }
}

// Fonction principale d'upload avec concurrence limitée
async function uploadFiles(files, getUrl) {
  const MAX_CONCURRENCY = 5;
  const queue = [...files];
  let active = 0;
  let done = 0;
  const results = new Map(); // Pour stocker les résultats par fichier

  return new Promise((resolve, reject) => {
    const next = () => {
      if (done === files.length) {
        return resolve(results);
      }

      while (active < MAX_CONCURRENCY && queue.length) {
        const file = queue.shift();
        active++;

        (async () => {
          const key = `uploads/${file.name}`;
          
          // Mettre à jour l'UI pour indiquer le début de l'upload
          updateFileStatus(file.name, "uploading", "Upload en cours...");

          try {
            // Obtenir l'URL présignée
            const url = await getUrl(key, file.type);
            
            // Upload avec retries
            await uploadFileWithRetry(file, url);
            
            // Succès
            results.set(file.name, { success: true, key });
            updateFileStatus(file.name, "success", "✓ Upload réussi");
          } catch (err) {
            // Erreur
            results.set(file.name, { success: false, error: err.message });
            updateFileStatus(file.name, "error", `✗ Erreur: ${err.message}`);
          } finally {
            active--;
            done++;
            updateProgress(done, files.length);
            next();
          }
        })();
      }
    };

    next();
  });
}

// Fonction pour mettre à jour le statut d'un fichier dans l'UI
function updateFileStatus(fileName, status, message) {
  let fileItem = document.getElementById(`file-${fileName}`);
  
  if (!fileItem) {
    fileItem = document.createElement("div");
    fileItem.id = `file-${fileName}`;
    fileItem.className = `file-item ${status}`;
    fileItem.innerHTML = `
      <span class="file-name">${fileName}</span>
      <span class="file-status">${message}</span>
    `;
    fileList.appendChild(fileItem);
  } else {
    fileItem.className = `file-item ${status}`;
    fileItem.querySelector(".file-status").textContent = message;
  }
}

// Fonction pour mettre à jour la barre de progression
function updateProgress(done, total) {
  const percentage = total > 0 ? (done / total) * 100 : 0;
  progressBar.style.width = `${percentage}%`;
  progressBar.textContent = `${Math.round(percentage)}%`;
  progressText.textContent = `${done} / ${total} fichiers`;
}

// Gestionnaire de sélection de fichiers
fileInput.addEventListener("change", (e) => {
  selectedFiles = Array.from(e.target.files);
  uploadBtn.disabled = selectedFiles.length === 0;
  
  if (selectedFiles.length > 0) {
    // Afficher la liste des fichiers sélectionnés
    fileList.innerHTML = "";
    selectedFiles.forEach((file) => {
      const fileItem = document.createElement("div");
      fileItem.className = "file-item";
      fileItem.innerHTML = `
        <span class="file-name">${file.name}</span>
        <span class="file-status">En attente...</span>
      `;
      fileList.appendChild(fileItem);
    });
  }
});

// Gestionnaire de clic sur le bouton d'upload
uploadBtn.addEventListener("click", async () => {
  if (selectedFiles.length === 0) return;

  // Désactiver le bouton et l'input
  uploadBtn.disabled = true;
  fileInput.disabled = true;
  errorMessage.style.display = "none";
  
  // Afficher la section de progression
  progressSection.style.display = "block";
  updateProgress(0, selectedFiles.length);

  try {
    // Fonction wrapper pour obtenir l'URL présignée
    const getUrl = async (key, contentType) => {
      return await getPresignedUrl(key, contentType);
    };

    // Lancer l'upload
    await uploadFiles(selectedFiles, getUrl);
    
    console.log("Tous les uploads sont terminés");
  } catch (error) {
    console.error("Erreur lors de l'upload:", error);
    errorMessage.textContent = `Erreur: ${error.message}`;
    errorMessage.style.display = "block";
  } finally {
    // Réactiver le bouton et l'input
    uploadBtn.disabled = false;
    fileInput.disabled = true;
  }
});

