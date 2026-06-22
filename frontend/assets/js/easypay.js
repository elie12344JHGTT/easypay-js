document.getElementById("paymentForm").addEventListener("submit", function (e) {
    e.preventDefault();

    // Génération d'une référence de commande unique basée sur le timestamp actuel
    const orderRef = "CMD" + Date.now();

    // Récupération de l'URL de base (ex: http://localhost/easypay-js/frontend) pour construire les liens de retour dynamiques si besoin
    const baseUrl = window.location.href.substring(0, window.location.href.lastIndexOf('/'));

    const methodInput = document.querySelector('input[name="method"]:checked');
    if (!methodInput) return;

    const method = methodInput.value;
    const isMobileMoney = method === 'MOBILE_MONEY';

    const payButton = document.getElementById('payButton');
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('spinner');
    const messageDiv = document.getElementById('message');

    // UI Feedback
    payButton.disabled = true;
    btnText.innerText = "Traitement en cours...";
    spinner.style.display = 'inline-block';
    messageDiv.innerHTML = "";
    messageDiv.style.color = "#333";

    // Common Data
    const baseData = {
        order_ref: orderRef,
        amount: parseFloat(document.getElementById("amount").value),
        currency: document.getElementById("currency").value,
        description: document.getElementById("description").value,
        customer_name: document.getElementById("customer_name").value,
        customer_email: document.getElementById("customer_email").value,
    };

    // Identifiants d'API EasyPay (À remplacer par vos vraies clés en production)
    // cid = Correlation ID
    // token = Publishable Key (JWT)
    const cid = encodeURIComponent("Y05BeXZ4MEk0NThLM3cwNFA3aW9hclhiL2VyQWdkKzB2SklqZjNIYkNGMGhLV0hLSWJiUTZTdz0=");
    const token = encodeURIComponent("eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NjI3MzgwNjksImp0aSI6Im9tdUFMcWc1UFNMS3daekRscEFxcWxJbmQ5eVJVRnhacUZRUXFPbWlsbFE9IiwiaXNzIjoiZUNvbVNBUy1TZWN1cmVkU2VydmVyIiwibmJmIjoxNzYyNzM4MDc5LCJleHAiOjE3NjI3NDUyNzksImRhdGEiOnsidXNlcklkIjoxODMxM319.-gSjHQjARH2fEUTrS6Vx4dl4-HAt9ek8Bh4owTb9Hrk");

    if (isMobileMoney) {
        // Préparation des données spécifiques au Mobile Money (ajoute le numéro de téléphone)
        const mobileMoneyData = {
            ...baseData,
            customer_phone: document.getElementById("customer_phone").value
        };

        // Appel à l'API d'initialisation Mobile Money (pas de redirection nécessaire)
        // Remarque : Passage en mode '/v2/' demandé.

        fetch(`https://www.e-com-easypay.com/v2/mobile-money/payment?cid=${cid}&token=${token}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mobileMoneyData)
        })
            .then(res => res.json())
            .then(response => {
                if (response.code == 1 && response.reference) {
                    messageDiv.innerHTML = "Une demande de paiement a été envoyée sur votre téléphone. Veuillez valider avec votre code PIN...";
                    messageDiv.style.color = "#0066cc";
                    // Start Polling API 3
                    startPolling(response.reference, baseUrl);
                } else {
                    showError(response.message || response.error || "Erreur d'initialisation Mobile Money");
                }
            })
            .catch(err => {
                console.error(err);
                showError("Erreur de connexion avec le serveur EasyPay.");
            });

    } else {
        // Préparation des données spécifiques à la Carte Bancaire
        // L'API a besoin des URLs de redirection (success, error, cancel) pour renvoyer le client après le paiement sur la page de la banque
        const ccData = {
            ...baseData,
            success_url: "https://easypay-js-frontend.onrender.com/success.html",
            error_url: "https://easypay-js-frontend.onrender.com/error.html",
            cancel_url: "https://easypay-js-frontend.onrender.com/cancel.html",
            language: "FR",
            channels: [{ channel: "CREDIT CARD" }]
        };

        fetch(`https://www.e-com-easypay.com/v2/payment/initialization?cid=${cid}&token=${token}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(ccData)
        })
            .then(res => res.json())
            .then(response => {
                if (response.code == 1) {
                    btnText.innerText = "Redirection vers la banque...";
                    window.location.href = "https://www.e-com-easypay.com/v2/payment/initialization?reference=" + response.reference;
                } else {
                    showError(response.message || "Erreur d'initialisation de la carte bancaire");
                }
            })
            .catch(err => {
                console.error(err);
                showError("Erreur de connexion avec le serveur EasyPay.");
            });
    }

    // Fonction pour afficher une erreur et réinitialiser le bouton
    function showError(msg) {
        messageDiv.innerHTML = "❌ " + msg;
        messageDiv.style.color = "red";
        payButton.disabled = false;
        btnText.innerText = "Payer maintenant";
        spinner.style.display = 'none';
    }

    // Fonction de vérification régulière du statut du paiement Mobile Money (Polling)
    // Elle interroge l'API EasyPay toutes les 5 secondes pour savoir si le client a tapé son code PIN sur son téléphone
    function startPolling(reference, baseUrl) {
        let attempts = 0;
        const maxAttempts = 24; // 24 * 5s = 120s timeout (2 minutes max)

        const poll = setInterval(() => {
            attempts++;
            if (attempts > maxAttempts) {
                clearInterval(poll);
                showError("Délai d'attente dépassé. Vous n'avez pas validé sur votre téléphone.");
                return;
            }

            fetch(`https://www.e-com-easypay.com/v2/payment/${reference}/checking-payment`, {
                method: "POST"
            })
                .then(res => res.json())
                .then(data => {
                    if (data && data.payment) {
                        const status = data.payment.status;
                        if (status === "SUCCESS") {
                            clearInterval(poll);
                            window.location.href = baseUrl + "/success.html?reference=" + reference;
                        } else if (status === "CANCELED") {
                            clearInterval(poll);
                            window.location.href = baseUrl + "/cancel.html?status=" + status;
                        } else if (status === "DECLINED" || status === "FAILED") {
                            clearInterval(poll);
                            window.location.href = baseUrl + "/error.html?status=" + status;
                        }
                        // Si le statut est autre chose (PENDING), on continue la boucle
                    }
                })
                .catch(err => {
                    console.error("Polling error:", err);
                    // On ne bloque pas sur une erreur réseau temporaire pendant le polling
                });
        }, 5000); // Vérification toutes les 5 secondes
    }
});