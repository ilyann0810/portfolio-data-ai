/*
  TOUT LE CONTENU EST ICI, POUR LES DEUX SITES (site-campus et site-futuriste).
  Modifiez ce fichier, enregistrez, rechargez la page : c'est tout.

  « exemple: true » affiche la mention « Exemple » sur un projet ou une personne,
  et le bandeau « Version de travail » en haut du site.
  Supprimez cette ligne dès que le contenu est réel.
*/

const CONTENU = {

  // Adresse qui reçoit les sujets proposés via le formulaire
  email: "data-ai@exemple.fr",

  /*
    CAMPUS
    lumiere : (site-campus) "reelle" suit l'heure du jour, "jour" garde le plein jour en permanence.
              Pour essayer une heure, ouvrez index.html?heure=21:30
    niveaux : nombre d'étages au-dessus du rez-de-chaussée (à vérifier, valeurs supposées)
    etages  : seuls les étages nommés ici sont cliquables.
              Un bâtiment sans étage nommé reste visible, mais ne s'ouvre pas.
    equipes : 3 au maximum par étage. « site: true » ouvre le portfolio.
  */
  campus: {
    nom: "Châtenay-Malabry",
    lumiere: "reelle",
    batiments: [
      {
        id: "forum", nom: "Forum", niveaux: 5,
        etages: {
          3: {
            nom: "Contrôle de gestion",
            equipes: [
              { nom: "Data & AI", site: true },
              { nom: "Équipe à nommer" },
              { nom: "Équipe à nommer" }
            ]
          }
        }
      },
      { id: "laplace", nom: "Laplace", niveaux: 4, etages: {} }
    ]
  },

  /*
    PROJETS
    id          : identifiant unique, sans espace ni accent (lien direct : index.html#projet/pain)
    metier      : le métier concerné. Les filtres se créent tout seuls à partir de cette valeur.
    statut      : texte libre, par exemple "En production", "En test", "En étude"
    chiffre     : le résultat clé, court ("−12 %", "3 h", "250"). Laissez "" si vous n'en avez pas.
    legende     : ce que mesure ce chiffre
    technologies: technologies et données utilisées
    motif       : "courbe", "cadres", "bulle", "document", "trajet", "barres" ou "etoiles"
    couleur     : couleur de la fenêtre
  */
  projets: [
    {
      exemple: true,
      id: "pain",
      nom: "Prévision des ventes de pain",
      metier: "Magasins",
      statut: "En production",
      chiffre: "XX %",
      legende: "de pertes en moins",
      resume: "Indique à chaque magasin combien de pièces cuire, heure par heure.",
      probleme: "Trop de cuisson finit en perte, pas assez vide le rayon avant la fin de journée.",
      solution: "Un modèle prévoit les ventes par article et par créneau, puis propose un plan de cuisson chaque matin.",
      utilisateurs: "Équipes en magasin",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["historique de ventes", "météo", "calendrier", "Python", "séries temporelles"],
      motif: "courbe", couleur: "#FFF000"
    },
    {
      exemple: true,
      id: "photo-rayon",
      nom: "Contrôle photo des rayons",
      metier: "Magasins",
      statut: "En test",
      chiffre: "XX min",
      legende: "gagnées par contrôle",
      resume: "Repère sur une simple photo les produits manquants ou mal placés.",
      probleme: "Vérifier l'implantation d'un rayon à l'œil prend du temps et dépend de la personne qui contrôle.",
      solution: "Un modèle de vision compare la photo du rayon au plan prévu et liste les écarts à corriger.",
      utilisateurs: "Responsables de magasin",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["photos de rayons", "plans d'implantation", "détection d'objets", "PyTorch"],
      motif: "cadres", couleur: "#9C6B5E"
    },
    {
      exemple: true,
      id: "assistant",
      nom: "Assistant documentaire",
      metier: "Siège",
      statut: "En production",
      chiffre: "XXX",
      legende: "questions par semaine",
      resume: "Répond aux questions sur les procédures internes en citant ses sources.",
      probleme: "Les procédures sont réparties dans de nombreux documents, difficiles à retrouver.",
      solution: "Un assistant cherche dans les documents autorisés et répond en indiquant le passage utilisé.",
      utilisateurs: "Collaborateurs du siège",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["procédures internes", "recherche sémantique", "modèle de langage", "gestion des droits"],
      motif: "bulle", couleur: "#4F6B52"
    },
    {
      exemple: true,
      id: "factures",
      nom: "Lecture des factures",
      metier: "Siège",
      statut: "En production",
      chiffre: "XX %",
      legende: "traitées sans saisie",
      resume: "Extrait les montants et références des factures, puis signale les anomalies.",
      probleme: "La saisie manuelle des factures est lente et source d'erreurs.",
      solution: "Les champs utiles sont lus automatiquement. Seuls les cas douteux passent par une vérification humaine.",
      utilisateurs: "Comptabilité fournisseurs",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["factures PDF", "OCR", "extraction de champs", "règles de contrôle"],
      motif: "document", couleur: "#0A6BC9"
    },
    {
      exemple: true,
      id: "tournees",
      nom: "Optimisation des tournées",
      metier: "Logistique",
      statut: "En étude",
      chiffre: "XX km",
      legende: "évités par tournée",
      resume: "Propose l'ordre de livraison le plus court entre l'entrepôt et les magasins.",
      probleme: "Les tournées évoluent peu alors que les volumes et les horaires changent chaque semaine.",
      solution: "Un algorithme recalcule les trajets en tenant compte des créneaux et de la capacité des camions.",
      utilisateurs: "Planificateurs transport",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["volumes livrés", "créneaux horaires", "cartographie", "recherche opérationnelle"],
      motif: "trajet", couleur: "#00356F"
    },
    {
      exemple: true,
      id: "ruptures",
      nom: "Alerte sur les ruptures",
      metier: "Logistique",
      statut: "En test",
      chiffre: "X jours",
      legende: "d'anticipation",
      resume: "Signale les articles qui risquent de manquer avant que le rayon soit vide.",
      probleme: "Une rupture est souvent constatée une fois le rayon déjà vide.",
      solution: "Un score de risque par article et par entrepôt alimente un tableau de bord mis à jour chaque jour.",
      utilisateurs: "Approvisionnement",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["stocks", "commandes", "SQL", "classification", "Power BI"],
      motif: "barres", couleur: "#C8101A"
    },
    {
      exemple: true,
      id: "avis",
      nom: "Analyse des avis clients",
      metier: "Clients",
      statut: "En production",
      chiffre: "XX",
      legende: "thèmes suivis",
      resume: "Classe les avis par thème et montre ce qui monte d'une semaine à l'autre.",
      probleme: "Les avis sont trop nombreux pour être tous lus, et les signaux faibles passent inaperçus.",
      solution: "Chaque avis est classé par thème et par tonalité, puis résumé dans une synthèse hebdomadaire.",
      utilisateurs: "Relation client, Achats",
      depuis: "Mois année",
      equipe: "Prénom Nom, Prénom Nom",
      technologies: ["avis publics", "classification de texte", "modèle de langage", "Python"],
      motif: "etoiles", couleur: "#9CC7E6"
    }
  ],

  /*
    RÉSULTATS (le ticket de caisse)
    valeur : un nombre sans espace ni unité (1234 ou 12.5).
             "projets" compte les projets ci-dessus, "production" ceux dont le statut est "En production".
    calcul : expliquez d'où viennent les chiffres. C'est la première question qu'on vous posera.
  */
  resultats: {
    calcul: "Expliquez ici comment les gains sont estimés : période, périmètre et source des données.",
    lignes: [
      { libelle: "Projets menés", valeur: "projets" },
      { libelle: "Déjà en production", valeur: "production" },
      { exemple: true, libelle: "Collaborateurs qui s'en servent", valeur: 123 },
      { exemple: true, libelle: "Temps rendu aux équipes", valeur: 1234, unite: "h par an" }
    ],
    total: { exemple: true, libelle: "Économies réalisées", valeur: 123456, unite: "€ par an" }
  },

  /*
    ÉQUIPE
    photo : déposez l'image dans le dossier « commun/photos », puis indiquez "../commun/photos/nom.jpg".
            Sans photo, les initiales s'affichent.
    pour  : les sujets sur lesquels solliciter la personne
  */
  equipe: [
    { exemple: true, nom: "Prénom Nom", role: "Responsable Data & AI", pour: "Priorités, budget, nouveaux sujets", photo: "" },
    { exemple: true, nom: "Prénom Nom", role: "Data scientist", pour: "Prévision, modèles statistiques", photo: "" },
    { exemple: true, nom: "Prénom Nom", role: "Data engineer", pour: "Accès aux données, flux, qualité", photo: "" },
    { exemple: true, nom: "Prénom Nom", role: "Data analyst", pour: "Tableaux de bord, indicateurs", photo: "" },
    { exemple: true, nom: "Prénom Nom", role: "Ingénieur IA", pour: "Assistants, modèles de langage, vision", photo: "" },
    { exemple: true, nom: "Prénom Nom", role: "Alternant Data & AI", pour: "Prototypes, automatisation", photo: "" }
  ],

  // Les étapes d'un projet, dans l'ordre
  etapes: [
    { titre: "On en parle", texte: "Vous décrivez le problème. Pas besoin d'avoir une solution en tête." },
    { titre: "On regarde les données", texte: "Nous vérifions qu'elles existent, qu'elles sont fiables et que nous avons le droit de les utiliser." },
    { titre: "On teste en petit", texte: "Un prototype sur un périmètre réduit, avec les personnes qui s'en serviront." },
    { titre: "On déploie, ou on arrête", texte: "Si le test est concluant, nous passons en production. Sinon, nous vous disons pourquoi." }
  ]
};
