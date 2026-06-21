const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(bodyParser.json());

// Chemin vers le fichier de log
const logFilePath = path.join(__dirname, 'logs', 'ipn.log');

// Assurez-vous que le dossier logs existe
if (!fs.existsSync(path.join(__dirname, 'logs'))) {
    fs.mkdirSync(path.join(__dirname, 'logs'));
}

// Endpoint IPN : Réception des notifications POST d'EasyPay
app.post('/ipn', (req, res) => {
    const data = req.body;
    const timestamp = new Date().toISOString();

    // Vérifier si la structure contient "transaction" et "payment"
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
        
        // Répondre à EasyPay pour accuser réception (HTTP 200 OK)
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
