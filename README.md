# Upload Direct vers S3

Projet permettant l'upload direct de fichiers depuis le navigateur vers Amazon S3 via des URLs présignées (PUT), avec gestion de lots, concurrence limitée et reprises automatiques.

## Structure du projet

```
uploadthousandfilev3/
├── backend/           # Serveur Node/Express pour génération d'URLs présignées
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── frontend/         # Interface web pour l'upload
│   ├── index.html
│   ├── upload.js
│   └── styles.css
├── .gitignore
└── README.md
```

## Prérequis

- Node.js (v18 ou supérieur)
- Compte AWS avec accès S3
- Un bucket S3 configuré

## Installation

### Backend

1. Naviguer vers le dossier backend :
```bash
cd backend
```

2. Installer les dépendances :
```bash
npm install
```

3. Configurer les variables d'environnement :
```bash
cp .env.example .env
```

4. Éditer `.env` et renseigner vos informations AWS :
```env
AWS_REGION=us-east-1
BUCKET=your-bucket-name
PORT=3000
```

**Note** : Les credentials AWS peuvent être configurés de plusieurs façons :
- Variables d'environnement `AWS_ACCESS_KEY_ID` et `AWS_SECRET_ACCESS_KEY`
- Fichier `~/.aws/credentials` (via AWS CLI)
- IAM Role (si déployé sur EC2/ECS/Lambda)

### Frontend

Le frontend est une application statique. Vous pouvez :
- Ouvrir `frontend/index.html` directement dans le navigateur (après avoir démarré le backend)
- Ou servir les fichiers via un serveur web simple

## Utilisation

### Démarrer le backend

```bash
cd backend
npm start
```

Le serveur démarre sur `http://localhost:3000` par défaut.

### Accéder au frontend

1. Ouvrir `frontend/index.html` dans votre navigateur
2. Ou servir les fichiers avec un serveur HTTP simple :
```bash
# Depuis le dossier frontend
python -m http.server 8080
# Puis ouvrir http://localhost:8080
```

**Important** : Si vous servez le frontend depuis un autre port, modifier `API_BASE_URL` dans `frontend/upload.js`.

### Upload de fichiers

1. Cliquer sur "Sélectionner des fichiers" et choisir un ou plusieurs fichiers
2. Cliquer sur "Uploader"
3. Suivre la progression dans l'interface

## Fonctionnalités

- **Upload direct** : Les fichiers sont uploadés directement depuis le navigateur vers S3, sans passer par le serveur
- **Concurrence limitée** : Maximum 5 uploads simultanés (configurable dans `upload.js`)
- **Reprises automatiques** : Retry exponentiel jusqu'à 5 tentatives en cas d'échec
- **Gestion de lots** : Upload de plusieurs fichiers en une seule fois
- **Interface utilisateur** : Affichage de la progression et du statut de chaque fichier

## Configuration

### Limite de concurrence

Modifier `MAX_CONCURRENCY` dans `frontend/upload.js` :
```javascript
const MAX_CONCURRENCY = 5; // Nombre d'uploads simultanés
```

### Durée de validité des URLs présignées

Modifier `expiresIn` dans `backend/server.js` :
```javascript
return await getSignedUrl(s3, cmd, { expiresIn: 900 }); // 15 minutes
```

### Préfixe des fichiers uploadés

Modifier le préfixe dans `frontend/upload.js` :
```javascript
const key = `uploads/${file.name}`;
```

**Note** : Les fichiers conservent leur nom original. Si vous souhaitez éviter les écrasements en cas de fichiers avec le même nom, vous pouvez ajouter un UUID :
```javascript
const key = `uploads/${crypto.randomUUID()}-${file.name}`;
```

## Sécurité

- Les URLs présignées expirent après 15 minutes
- CORS configuré pour limiter les origines autorisées (à adapter selon vos besoins)

## Configuration AWS

### Permissions IAM requises

Votre utilisateur/role AWS doit avoir les permissions suivantes :

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:PutObjectAcl"
      ],
      "Resource": "arn:aws:s3:::your-bucket-name/*"
    }
  ]
}
```

### Configuration CORS du bucket S3

Le bucket S3 doit avoir une configuration CORS pour autoriser les requêtes depuis le navigateur. Ajoutez cette configuration dans la console AWS S3 :

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "POST"],
    "AllowedOrigins": ["http://localhost:3000", "http://localhost:8080"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

**Note** : Remplacez les origines par votre domaine de production en déploiement.

### Politique de bucket (optionnel)

Si vous souhaitez restreindre les uploads, vous pouvez ajouter une politique de bucket :

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowPresignedPut",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::your-bucket-name/uploads/*"
    }
  ]
}
```

## Dépannage

### Erreur 403 (Forbidden)

Si vous obtenez une erreur 403 lors de l'upload :

1. **Vérifier les permissions IAM** : Assurez-vous que votre utilisateur/role AWS a les permissions `s3:PutObject` sur le bucket
2. **Vérifier la configuration CORS** : Le bucket doit autoriser les requêtes PUT depuis votre origine
3. **Vérifier la politique du bucket** : Certaines politiques de bucket peuvent bloquer les uploads
4. **Vérifier les credentials** : Assurez-vous que les credentials AWS sont correctement configurés dans `.env` ou via AWS CLI

### Erreur CORS

Si vous rencontrez des erreurs CORS, vérifier :
- Que le backend est bien démarré
- Que l'URL dans `frontend/upload.js` correspond
- Que la configuration CORS du bucket S3 autorise votre origine

### Erreur d'authentification AWS

Vérifier que vos credentials AWS sont correctement configurés :
- Variables d'environnement `AWS_ACCESS_KEY_ID` et `AWS_SECRET_ACCESS_KEY` dans `.env`
- Ou fichier `~/.aws/credentials` (via AWS CLI)
- Ou IAM Role (si déployé sur EC2/ECS/Lambda)

### Fichiers non uploadés

Vérifier :
- Que le bucket S3 existe et est accessible
- Que la région AWS est correcte
- Que les permissions du bucket permettent les uploads

## Licence

ISC

