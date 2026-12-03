// -----------------------------------------------------------------------------
// Texts shown to the user (status, buttons, scene errors), English and
// French. "%P" stands for the provider chosen (Plivo or Telnyx), filled by
// `named()`. None of them ever holds a credential, a whole phone number or
// what the provider answered in free text.
// -----------------------------------------------------------------------------

const two = (n) => String(n).padStart(2, '0');

/** "14:05 UTC": the module serves every country, so the status names UTC. */
export function utcTime(t) {
  const d = new Date(t);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
}

/** The message with "%P" replaced by the provider's name. */
export function named(message, provider) {
  return { en: message.en.replaceAll('%P', provider), fr: message.fr.replaceAll('%P', provider) };
}

export const T = {
  status: {
    bad_provider: {
      en: 'Choose the provider (Plivo or Telnyx) in the configuration.',
      fr: 'Choisissez le fournisseur (Plivo ou Telnyx) dans la configuration.',
    },
    no_id: {
      en: 'Type the Plivo Auth ID in the configuration.',
      fr: "Saisissez l'Auth ID Plivo dans la configuration.",
    },
    bad_id: {
      en: 'The Plivo Auth ID must be letters and digits only: copy it again from the Plivo console.',
      fr: "L'Auth ID Plivo ne doit contenir que des lettres et des chiffres : copiez-le à nouveau depuis la console Plivo.",
    },
    no_key: {
      en: 'Type the %P credential in the configuration (Plivo: Auth Token; Telnyx: API key).',
      fr: "Saisissez l'identifiant secret %P dans la configuration (Plivo : Auth Token ; Telnyx : clé d'API).",
    },
    bad_key: {
      en: 'The %P secret holds characters it never has (spaces, accents): copy it again.',
      fr: "Le secret %P contient des caractères qu'il n'a jamais (espaces, accents) : copiez-le à nouveau.",
    },
    bad_profile: {
      en: 'The Telnyx messaging profile id must be a UUID (as shown in the Telnyx portal): nothing is sent until it is fixed.',
      fr: "L'identifiant du profil de messagerie Telnyx doit être un UUID (comme affiché dans le portail Telnyx) : rien n'est envoyé tant qu'il n'est pas corrigé.",
    },
    no_sender: {
      en: 'Type the sender in the configuration (a number of your %P account, or an alphanumeric sender id). Telnyx also takes the number pool of a messaging profile.',
      fr: "Saisissez l'émetteur dans la configuration (un numéro de votre compte %P, ou un nom d'émetteur). Telnyx accepte aussi le groupe de numéros d'un profil de messagerie.",
    },
    bad_sender: {
      en: 'The sender must be 3 to 11 letters or digits (at least one letter), or a number starting with + or 00: nothing is sent until it is fixed.',
      fr: "L'émetteur doit faire 3 à 11 lettres ou chiffres (dont au moins une lettre), ou être un numéro commençant par + ou 00 : rien n'est envoyé tant qu'il n'est pas corrigé.",
    },
    no_profile: {
      en: 'Telnyx needs a messaging profile id with an alphanumeric sender: type it in the configuration.',
      fr: "Telnyx demande un identifiant de profil de messagerie avec un nom d'émetteur : saisissez-le dans la configuration.",
    },
    no_recipients: {
      en: 'Type the allowed numbers in the configuration: messages go only to them.',
      fr: 'Saisissez les numéros autorisés dans la configuration : les messages ne partent que vers eux.',
    },
    bad_recipients: {
      en: 'The allowed numbers do not read (international format with + or 00, 10 at most): nothing is sent until they are fixed.',
      fr: "Les numéros autorisés sont illisibles (format international avec + ou 00, 10 au plus) : rien n'est envoyé tant qu'ils ne sont pas corrigés.",
    },
    config_unread: (seconds) => ({
      en: `The configuration could not be read from Gladys: new try in ${seconds} s.`,
      fr: `La configuration n'a pas pu être lue depuis Gladys : nouvel essai dans ${seconds} s.`,
    }),
    refused: {
      en: '%P refused the credentials at the last send (401): no scene uses them any more. Type other ones, or check them with "Send a test SMS" or "Check the account".',
      fr: "%P a refusé les identifiants au dernier envoi (401) : plus aucune scène ne les utilise. Saisissez-en d'autres, ou vérifiez-les avec « Envoyer un SMS de test » ou « Vérifier le compte ».",
    },
    paused: (time, why) => ({
      en: `%P ${why === 'rate_limited' ? 'asked to slow down (429)' : 'is failing (5xx)'}: nothing is sent before ${time}.`,
      fr: `%P ${why === 'rate_limited' ? 'a demandé de ralentir (429)' : 'est en panne (5xx)'} : rien n'est envoyé avant ${time}.`,
    }),
    forbidden: {
      en: '%P refused the rights of the account at the last send (403): check the account, its credit and the sender in the %P portal.',
      fr: "%P a refusé les droits du compte au dernier envoi (403) : vérifiez le compte, son crédit et l'émetteur dans le portail %P.",
    },
    ready: (cap) => ({
      en: `Ready (%P): messages leave only from a scene action or the test button, to the allowed numbers, ${cap} SMS per 24 hours at most.`,
      fr: `Prêt (%P) : un message ne part que d'une action de scène ou du bouton de test, vers les numéros autorisés, ${cap} SMS par 24 heures au plus.`,
    }),
    data_unwritable: {
      en: ' /data could not be written: until it is, 2 SMS per 24 hours at most leave.',
      fr: " /data n'a pas pu être écrit : tant qu'il ne l'est pas, 2 SMS par 24 heures au plus partent.",
    },
    data_unreadable: {
      en: ' /data is unreadable: until it is read, 2 SMS per 24 hours at most leave.',
      fr: " /data est illisible : tant qu'il n'est pas lu, 2 SMS par 24 heures au plus partent.",
    },
  },

  // Why a message did not leave, or may have left.
  reason: {
    bad_provider: { en: 'no provider chosen', fr: 'aucun fournisseur choisi' },
    no_id: { en: 'no Plivo Auth ID', fr: "pas d'Auth ID Plivo" },
    bad_id: { en: 'the Plivo Auth ID does not read', fr: "l'Auth ID Plivo est illisible" },
    no_key: { en: 'no %P secret', fr: 'pas de secret %P' },
    bad_key: { en: 'the %P secret does not read', fr: 'le secret %P est illisible' },
    bad_profile: {
      en: 'the Telnyx messaging profile id does not read',
      fr: "l'identifiant du profil de messagerie Telnyx est illisible",
    },
    no_sender: { en: 'no sender', fr: "pas d'émetteur" },
    bad_sender: { en: 'the sender does not read', fr: "l'émetteur est illisible" },
    no_profile: {
      en: 'an alphanumeric sender needs a Telnyx messaging profile',
      fr: "un nom d'émetteur demande un profil de messagerie Telnyx",
    },
    data_pending: { en: '/data is not read yet', fr: "/data n'est pas encore lu" },
    data_unsafe: {
      en: '/data is unreadable or could not be written: 2 SMS per 24 hours at most',
      fr: "/data est illisible ou n'a pas pu être écrit : 2 SMS par 24 heures au plus",
    },
    config_unread: {
      en: 'the configuration is not read yet',
      fr: "la configuration n'est pas encore lue",
    },
    no_recipients: {
      en: 'no allowed number in the configuration',
      fr: 'aucun numéro autorisé dans la configuration',
    },
    bad_recipients: {
      en: 'the allowed numbers of the configuration do not read',
      fr: 'les numéros autorisés de la configuration sont illisibles',
    },
    bad_number: {
      en: 'a number does not read (international format with + or 00)',
      fr: 'un numéro est illisible (format international avec + ou 00)',
    },
    national: {
      en: 'a number is written without its country code (start it with + or 00)',
      fr: 'un numéro est écrit sans son indicatif de pays (commencez-le par + ou 00)',
    },
    not_listed: {
      en: 'a number is not among the allowed numbers of the configuration',
      fr: "un numéro n'est pas parmi les numéros autorisés de la configuration",
    },
    empty_text: { en: 'the text is empty', fr: 'le texte est vide' },
    queue_full: {
      en: 'too many messages waiting for their turn',
      fr: 'trop de messages attendent leur tour',
    },
    time: { en: 'no time left for the request', fr: 'plus le temps de faire la requête' },
    stopped: { en: 'the integration stopped', fr: "l'intégration s'est arrêtée" },
    paused: { en: '%P asked for a pause', fr: '%P a demandé une pause' },
    cap: {
      en: 'the cap of SMS per 24 hours is reached',
      fr: 'le plafond de SMS par 24 heures est atteint',
    },
    refused: {
      en: 'the %P credentials were refused (401)',
      fr: 'les identifiants %P ont été refusés (401)',
    },
    forbidden: { en: 'refused by %P (403)', fr: 'refusé par %P (403)' },
    invalid: { en: 'refused by %P as invalid', fr: 'refusé par %P comme invalide' },
    rate_limited: {
      en: '%P asked to slow down (429)',
      fr: '%P a demandé de ralentir (429)',
    },
    server: { en: '%P failed (5xx)', fr: '%P en panne (5xx)' },
    timeout: { en: '%P did not answer in time', fr: "%P n'a pas répondu à temps" },
    network: { en: 'network error', fr: 'erreur réseau' },
    redirect: { en: 'unexpected redirect', fr: 'redirection inattendue' },
    http: { en: 'unexpected answer', fr: 'réponse inattendue' },
    too_large: { en: 'answer too large', fr: 'réponse trop grande' },
    unreadable: { en: 'answer that does not read', fr: 'réponse illisible' },
    unknown_status: { en: 'unknown message status', fr: 'état de message inconnu' },
  },

  /** The summary of a send, for the scene log and the test button. */
  summary({ accepted, uncertain, notSent, reasons, truncated }) {
    const why = (lang) => [...reasons].map((r) => T.reason[r]?.[lang] ?? r).join(', ');
    const parts = { en: [], fr: [] };
    if (accepted) {
      parts.en.push(`${accepted} SMS accepted by %P`);
      parts.fr.push(`${accepted} SMS accepté(s) par %P`);
    }
    if (uncertain) {
      parts.en.push(
        `${uncertain} sent without confirmation (may have left: not tried again, to avoid a second paid message)`,
      );
      parts.fr.push(
        `${uncertain} envoyé(s) sans confirmation (a pu partir : pas de nouvel essai, pour éviter un second message payant)`,
      );
    }
    if (notSent) {
      parts.en.push(`${notSent} not sent`);
      parts.fr.push(`${notSent} non envoyé(s)`);
    }
    let en = parts.en.join('; ');
    let fr = parts.fr.join(' ; ');
    if (reasons.size) {
      en += ` (${why('en')})`;
      fr += ` (${why('fr')})`;
    }
    if (truncated) {
      en += '. The text was cut to the maximum number of parts per message.';
      fr += '. Le texte a été coupé au nombre maximal de parties par message.';
    }
    return { en: `${en}.`.replace('..', '.'), fr: `${fr}.`.replace('..', '.') };
  },

  check: {
    ok: (balance) => ({
      en: `%P accepted the credentials.${balance ? ` Balance: ${balance}.` : ''}`,
      fr: `%P a accepté les identifiants.${balance ? ` Solde : ${balance}.` : ''}`,
    }),
    refused: {
      en: 'The %P account API refused the credentials (401). This alone does not block sending: the "Send a test SMS" button tells whether they can send.',
      fr: "L'API de compte %P a refusé les identifiants (401). Cela seul ne bloque pas l'envoi : le bouton « Envoyer un SMS de test » dit s'ils peuvent envoyer.",
    },
    refused_blocked: {
      en: 'The %P account API refused the credentials (401), and %P had already refused them for sending: scenes still do not use them. Type other ones, or check them with "Send a test SMS".',
      fr: "L'API de compte %P a refusé les identifiants (401), et %P les avait déjà refusés à l'envoi : les scènes ne les utilisent toujours pas. Saisissez-en d'autres, ou vérifiez-les avec « Envoyer un SMS de test ».",
    },
    no_balance: {
      en: '%P answered 403 to the balance request: the credentials may not read the balance. This says nothing about sending: the "Send a test SMS" button tells.',
      fr: "%P a répondu 403 à la demande de solde : les identifiants ne peuvent peut-être pas lire le solde. Cela ne dit rien de l'envoi : le bouton « Envoyer un SMS de test » le dit.",
    },
  },

  testText: 'Gladys: test SMS from the Plivo / Telnyx integration.',
};

/** An Error for a scene log: English first, then French. */
export function sceneError(message) {
  return new Error(`${message.en} | ${message.fr}`);
}

/** A reason alone, as a two-language message. */
export function reasonMessage(code, prefix = { en: 'Nothing sent', fr: 'Rien envoyé' }) {
  const r = T.reason[code] ?? { en: code, fr: code };
  return { en: `${prefix.en}: ${r.en}.`, fr: `${prefix.fr} : ${r.fr}.` };
}
