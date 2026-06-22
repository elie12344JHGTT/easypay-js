const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

// Initialisation de l'application Express
const app = express();
// Le port sur lequel le serveur va écouter (3000 par défaut si non spécifié dans l'environnement)
const PORT = process.env.PORT || 3000;

// Middlewares (Intermédiaires)
// cors() permet d'accepter les requêtes d'autres domaines (évite les erreurs Cross-Origin)
app.use(cors());
// bodyParser.json() permet à Express de lire automatiquement le corps des requêtes en format JSON
app.use(bodyParser.json());

// Chemin vers le fichier de log
const logFilePath = path.join(__dirname, 'logs', 'ipn.log');

// Assurez-vous que le dossier logs existe
if (!fs.existsSync(path.join(__dirname, 'logs'))) {
    fs.mkdirSync(path.join(__dirname, 'logs'));
}

// Endpoint IPN (Webhook) : C'est ici qu'EasyPay enverra automatiquement une requête POST
// pour nous informer du succès ou de l'échec d'un paiement, sans intervention humaine.
app.post('/ipn', (req, res) => {
    // req.body contient les données JSON envoyées par EasyPay
    const data = req.body;
    const timestamp = new Date().toISOString();

    // On vérifie d'abord que la structure du JSON reçu correspond bien à ce qu'on attend d'EasyPay
    // (Il doit contenir les objets "transaction" et "payment")
    if (data && data.transaction && data.payment) {
        const orderRef = data.transaction.order_ref;
        const easypayRef = data.transaction.reference;
        const channel = data.payment.channel;
        const status = data.payment.status;

        // Formater le message de log avec les informations clés
        const logMessage = `[${timestamp}] IPN REÇUE - Commande: ${orderRef} | Statut: ${status} | Canal: ${channel} | Réf: ${easypayRef}\n`;
        
        // Ajouter la donnée JSON brute complète
        const rawLog = `[${timestamp}] DATA: ${JSON.stringify(data)}\n------------------------------------------------------------\n`;

        // Écrire dans le fichier de log (append)
        fs.appendFile(logFilePath, logMessage + rawLog, (err) => {
            if (err) {
                console.error('Erreur lors de l\'écriture du log IPN:', err);
            }
        });

        console.log(logMessage.trim());
        
        // TRÈS IMPORTANT : Il faut toujours répondre à EasyPay avec un statut HTTP 200 (OK)
        // Sinon, EasyPay pensera que notre serveur est en panne et renverra la notification plusieurs fois.
        res.status(200).json({ status: "success", message: "Notification IPN traitée avec succès" });
    } else {
        console.warn(`[${timestamp}] IPN INVALIDE reçue:`, data);
        res.status(400).json({ status: "error", message: "Format de notification invalide" });
    }
});

// Endpoint de test pour vérifier si le serveur tourne (GET /)
app.get('/', (req, res) => {
    res.send('Serveur IPN EasyPay en ligne. Endpoint POST: /ipn');
});

// Lancement du serveur
app.listen(PORT, () => {
    console.log(`=======================================`);
    console.log(` Serveur IPN démarré sur le port ${PORT}`);
    console.log(` URL Endpoint IPN : http://localhost:${PORT}/ipn`);
    console.log(` Fichier de log   : /logs/ipn.log`);
    console.log(`=======================================`);
});
