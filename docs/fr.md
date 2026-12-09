# SMS Plivo / Telnyx pour Gladys Assistant

**Non officiel**, sans lien avec Plivo ni Telnyx. Jamais testé avec un vrai compte Plivo ou Telnyx : le
format de l'API vient de leur documentation publique (API Message de Plivo, API Messaging v2 de Telnyx,
lue le 3 décembre 2026) ; les tests tournent contre de faux serveurs construits d'après elle.

Cette intégration envoie des SMS depuis vos scènes Gladys par votre propre compte chez **un** des deux
fournisseurs, choisi dans la configuration : [Plivo](https://www.plivo.com/) ou
[Telnyx](https://telnyx.com/). Chaque message est payé sur ce compte.

- **Envoi seulement** : rien n'est reçu, aucune réponse n'est lue.
- **Un seul fournisseur à la fois** : seuls les identifiants du fournisseur choisi sont lus et envoyés ;
  les champs de l'autre sont ignorés, quoi qu'ils contiennent.
- Un message ne part que de l'**action de scène** « Envoyer un SMS (Plivo / Telnyx) » ou d'un clic sur
  le bouton « Envoyer un SMS de test ». Rien au démarrage, à une reconnexion, ni quand vous enregistrez
  la configuration.
- Les messages ne partent **que vers les numéros autorisés** saisis dans la configuration.

Plivo et son logo sont des marques de Plivo Inc. ; Telnyx et son logo sont des marques de Telnyx LLC. Cette intégration est non officielle, sans lien avec Plivo Inc. ni Telnyx LLC, et non approuvée par eux.

## Avant de commencer

**Plivo** : dans la [console Plivo](https://console.plivo.com/), copiez l'**Auth ID** et l'**Auth
Token** de la page d'accueil. Il faut un émetteur : un numéro Plivo de votre compte, ou un nom
d'émetteur là où le pays destinataire l'accepte.

**Telnyx** : dans le [portail Telnyx](https://portal.telnyx.com/), créez une **clé d'API** (API Keys).
Il faut un émetteur (un numéro Telnyx avec la messagerie activée), ou un **profil de messagerie** (son
identifiant, un UUID) : avec un profil et sans émetteur, Telnyx choisit un numéro du groupe de numéros
du profil ; un nom d'émetteur demande un profil.

Puis dans Gladys : installez l'intégration, choisissez le fournisseur, saisissez ses identifiants,
l'émetteur et les numéros autorisés, enregistrez. Cliquez sur **Vérifier le compte** : le fournisseur
dit s'il accepte les identifiants et donne le solde (aucun message envoyé). Si vous le souhaitez,
cliquez sur **Envoyer un SMS de test** (un SMS payant, compté dans le plafond).

## Configuration

| Réglage                               | Rôle                                                                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fournisseur                           | Plivo (par défaut) ou Telnyx. Seuls les champs de ce fournisseur sont lus.                                                                              |
| Auth ID Plivo                         | Plivo seulement : lettres et chiffres ; il figure aussi dans le chemin des adresses Plivo.                                                              |
| Auth Token Plivo                      | Plivo seulement. Gardé par Gladys dans sa base, jamais réaffiché, envoyé seulement à Plivo (en-tête `Authorization` de `https://api.plivo.com`, Basic). |
| Clé d'API Telnyx                      | Telnyx seulement. Gardée par Gladys dans sa base, jamais réaffichée, envoyée seulement à Telnyx (en-tête `Authorization` de `https://api.telnyx.com`).  |
| Identifiant du profil de messagerie   | Telnyx seulement, facultatif : un UUID. Nécessaire avec un nom d'émetteur ; sans émetteur, le groupe de numéros du profil.                              |
| Émetteur                              | Un numéro de votre compte (+ ou 00) ou un nom d'émetteur (3 à 11 lettres ou chiffres, dont au moins une lettre). Obligatoire pour Plivo.                |
| Numéros autorisés                     | Obligatoire. Les seuls numéros vers lesquels un message peut partir, format international, séparés par des virgules, 10 au plus.                        |
| Nombre maximal de SMS par 24 heures   | Plafond de sécurité, de 1 à 200 (20 par défaut), quel que soit le fournisseur. Voir plus bas.                                                           |
| Nombre maximal de parties par message | De 1 à 10 (3 par défaut) : au-delà, le texte est coupé et se termine par « ... ».                                                                       |
| Accents                               | « Les garder » (par défaut) ou « Simplifier » (voir plus bas).                                                                                          |

### Numéros acceptés

Seulement le format international : `+` ou `00`, puis l'indicatif du pays et le numéro (8 à 15
chiffres), par exemple `+33 6 12 34 56 78`, `0044 7700 900123`. Un numéro national
(`06 12 34 56 78`) est refusé : le module sert tous les pays et ne peut pas deviner lequel. Espaces,
points, tirets et parenthèses sont ignorés.

Un numéro n'est jamais écrit en entier dans les journaux ni dans les messages : seuls les 3 premiers et
les 2 derniers chiffres apparaissent (`+336******78`).

## L'action de scène

« Envoyer un SMS (Plivo / Telnyx) » a deux champs :

- **Texte** (obligatoire) : Gladys y remplace les variables de la scène.
- **Numéros** (facultatif) : certains des numéros autorisés, séparés par des virgules ; vide, tous. Un
  numéro hors de la liste, ou une valeur qui n'est pas du texte (une liste, un nombre), refuse toute
  l'action (rien n'est envoyé).

Sorties, pour les actions suivantes de la scène :

- `sent` : SMS acceptés par le fournisseur ;
- `not_sent` : destinataires non atteints (refusés, non essayés, ou sans confirmation) ;
- `message_ids` : identifiants des messages acceptés chez le fournisseur, séparés par des virgules ;
- `truncated` : vrai quand le texte a été coupé.

Quand rien n'est accepté, l'action échoue avec la raison dans le journal de la scène (« Rien envoyé : le
plafond de SMS par 24 heures est atteint », …) ; la scène continue. Les destinataires sont servis l'un
après l'autre, une requête chacun : un numéro refusé comme invalide (400, 422 de Telnyx) n'arrête pas
le suivant ; des identifiants refusés, un 403, une pause, une panne ou un délai dépassé arrêtent les
suivants.

Gladys donne une minute à une action, sa propre attente de la connexion comprise ; le module en prend
40 secondes. Une requête dure 10 secondes au plus ; un destinataire à qui il reste moins de 16,5
secondes (la requête et les deux écritures de `/data` autour) n'est pas essayé.

## Les garde-fous

- **Numéros autorisés seulement** : un numéro hors de la liste est refusé avant toute requête. La liste,
  le fournisseur et ses identifiants sont relus juste avant chaque requête : un numéro retiré pendant
  que son message attend n'est pas envoyé.
- **Plafond quotidien** (24 heures glissantes, un seul compte pour les deux fournisseurs) : un envoi qui
  porterait les SMS facturés des 24 dernières heures au-delà du réglage est refusé (un texte de 2
  parties compte 2, chaque destinataire compte). Le nombre de parties est celui que calcule le module ;
  quand Telnyx en annonce plus dans sa réponse, le compte est relevé ensuite (Plivo ne le dit pas). Un
  message est compté et écrit dans `/data` avant que sa requête parte ; il n'est rendu que quand le
  fournisseur ne l'a sûrement pas pris : serveur introuvable, connexion refusée, un 429, ou une erreur
  documentée comme répondue avant toute mise en file (Plivo : 400, 401, 404 ; Telnyx : 400, 401, 403,
  404, 422). Toute autre erreur 4xx (402, un 403 ou 422 de Plivo, 408, 409, 413…) compte comme « a pu
  partir ». Un redémarrage ne remet donc pas le compte à zéro. Au démarrage, un envoi attend la lecture
  de `/data` (3 secondes au plus) ; une entrée abîmée de `/data` compte comme un message envoyé à ce
  moment. Quand `/data` est illisible, trop lent, ou ne peut pas être écrit (le statut le dit dans
  chaque cas), un budget de secours compté en mémoire s'applique : 2 SMS par 24 heures au plus ; au-delà,
  rien ne part tant que `/data` ne se lit et ne s'écrit pas à nouveau. Un redémarrage dans cet état
  repart de ce budget de secours. Un `/data` qui n'existe pas encore (premier démarrage) donne le
  plafond normal.
- **Jamais renvoyé** quand un message a pu partir (délai dépassé, connexion coupée, erreur 5xx, un 4xx
  hors de la liste ci-dessus, une réponse illisible ou avec un état que ce module ne connaît pas, comme
  un `sending_failed` de Telnyx) : un second essai pourrait être un second message payant. Le résultat
  dit « envoyé sans confirmation ». Avec Telnyx, chaque message porte en plus sa propre
  `Idempotency-Key`.
- **Une requête à la fois** ; 20 tâches au plus attendent leur tour, les suivantes sont refusées.
- **Pause** : après un 429 (le fournisseur demande de ralentir), la durée qu'il donne (`Retry-After`),
  entre 60 s et 6 h ; après une erreur 5xx, 60 s, doublées à chaque nouvelle erreur, 6 h au plus. Rien
  n'est envoyé pendant la pause, boutons compris ; elle est gardée dans `/data`.
- **Identifiants refusés à l'envoi** (401 à l'envoi d'un message) : plus aucune scène ne les utilise.
  Deux courtes empreintes (8 bits chacune, salées) du fournisseur et de ses identifiants sont gardées
  dans `/data`, jamais un identifiant. Le refus est levé en changeant de fournisseur ou d'identifiants
  (de nouveaux sont essayés ; après un redémarrage, sauf si les deux empreintes coïncident par hasard, 1 sur 65 536), ou par un succès de l'un des deux boutons. Un 401 du bouton
  « Vérifier le compte » (API de solde) ne bloque pas l'envoi.
- **403 à un envoi** (Telnyx) : le statut le dit ; l'envoi suivant est tout de même essayé (le
  fournisseur décide).

## Texte, accents et coût

Un SMS contient 160 caractères de l'alphabet SMS (GSM 7 bits), ou 153 par partie au-delà. Cet alphabet
a é, è, à, ù, ì, ò, Ç mais **pas** ê, â, î, ô, û, ë, ï, ç, œ, ’, « », ni les emojis : un seul d'entre
eux fait passer tout le texte en Unicode, 70 caractères par SMS (67 par partie). Les caractères € [ ] {
} ^ ~ | \ comptent double. 10 parties au plus restent sous les limites des deux fournisseurs (Plivo :
1 600 caractères GSM ou 737 Unicode).

« Simplifier » remplace ê par e, ç par c, œ par oe, ’ par ', « » par ", – par -, … par ..., l'espace
insécable par une espace. Un emoji reste tel quel.

Les caractères de contrôle et invisibles sont retirés, les retours à la ligne sont gardés.

## Statut

Le statut de l'intégration dit : prêt (avec le fournisseur et le plafond), fournisseur, identifiants,
émetteur, profil ou numéros autorisés absents ou illisibles, identifiants refusés, pause en cours et son
heure de fin (UTC), 403 au dernier envoi, configuration pas encore lue (nouvel essai après 5 s, 10 s,
30 s, 1 min, puis toutes les 5 min), `/data` illisible ou trop lent, `/data` non écrit.

## Données

- Envoyé à Plivo : l'Auth ID (chemin et en-tête) et l'Auth Token (en-tête), puis `src`, `dst`, `text`,
  `type: "sms"`. Envoyé à Telnyx : la clé d'API (en-tête), puis `from` (si renseigné), `to`, `text`,
  `type: "SMS"`, `messaging_profile_id` (si renseigné).
- Gardé dans `/data/plivo-telnyx-state.json` : l'heure et le nombre de parties des messages des 24
  dernières heures, la pause en cours, le sel et les deux empreintes de 8 bits d'identifiants refusés.
  Aucun identifiant, aucun numéro, aucun texte.
- Journaux : numéros masqués, nombre de parties, code d'erreur Telnyx (des chiffres), jamais le texte
  ni un identifiant.

## Limites

- Ce n'est pas un canal de messagerie Gladys : l'action Gladys « Envoyer un message » ne passe pas par
  lui. Voulu : un canal recevrait aussi les messages système de Gladys, autant de messages payants
  envoyés sans action de scène.
- Les accusés de réception ne sont pas suivis : « accepté » veut dire que le fournisseur a mis le
  message en file, pas qu'il est arrivé.
- Les Powerpacks Plivo (`powerpack_uuid`) ne sont pas proposés dans cette première version : un
  émetteur Plivo est nécessaire.
