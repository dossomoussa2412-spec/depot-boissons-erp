# Dépôt Ivoire Boissons — ERP / POS & Module RH (Abidjan, Côte d'Ivoire)

Application web complète de gestion de dépôt de boissons (grossiste / demi-grossiste) avec suivi des liquides, casiers/bouteilles vides consignés, ventes à crédit, caisse POS, Z de caisse, Ressources Humaines & Paie, et contrôle d'accès granulaire.

## Stack technique
- **Framework** : Next.js 15 (App Router) + React + TypeScript
- **Style** : Tailwind CSS
- **Base de données** : PostgreSQL (compatible Neon) + Prisma ORM
- **Sécurité** : Sessions signées HTTP-only (`jose`), mots de passe hashés (`bcryptjs`), vérification stricte des permissions côté serveur et côté interface.

## Comptes de démonstration (après `db seed`)
| Rôle | Identifiant | Mot de passe | Accès |
| :--- | :--- | :--- | :--- |
| Administrateur / Gérant | `admin` | `Admin123!` | Accès complet (10/10 permissions) |
| Caissier | `caissier` | `Caisse123!` | Caisse POS & Clients uniquement (aucun accès aux prix d'achat, marges, RH, paie ou suppression de ventes) |
| Responsable RH | `rh` | `Rh123456!` | Module RH, Pointage, Congés & Paie |
| Gestionnaire Stock | `stock` | `Stock123!` | Catalogue, Stock, Emballages, Livraisons & Casse |

## Installation et démarrage sous Windows

1. **Configurer `.env`** :
   Ouvrez le fichier `.env` (copié depuis `.env.example`) et renseignez votre `DATABASE_URL` PostgreSQL (local ou Neon Serverless).
2. **Pousser le schéma Prisma vers PostgreSQL** :
   ```powershell
   npx prisma db push
   ```
3. **Injecter les données de démonstration (Abidjan)** :
   ```powershell
   npx prisma db seed
   ```
4. **Démarrer l'application en local** :
   ```powershell
   npm run dev
   ```
   Ouvrez ensuite [http://localhost:3000](http://localhost:3000).
