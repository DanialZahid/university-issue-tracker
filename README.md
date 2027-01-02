# University Complaint and Issue Tracking Platform

A web platform where students and faculty report campus issues, and the responsible department tracks and resolves them. Complaints are routed to the right department automatically, prioritized automatically, and every change is recorded in an audit trail.

**Live app:** https://university-issue-tracker.vercel.app

**Project board:** https://github.com/users/DanialZahid/projects/2

> Sign-in is limited to university Google accounts (`@iqra.edu.pk`). Other accounts are shown an "Access restricted" page.

---

## Contents

- [Problem](#problem)
- [Features](#features)
- [Smart features](#smart-features)
- [Roles](#roles)
- [Pages](#pages)
- [Design documents](#design-documents)
- [Use cases](#use-cases)
- [Business flow](#business-flow)
- [Complaint lifecycle](#complaint-lifecycle)
- [Database schema (ERD)](#database-schema-erd)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Running locally](#running-locally)
- [Sprints](#sprints)
- [Roadmap](#roadmap)
- [License](#license)

---

## Problem

Campus issues (a broken AC, a projector that doesn't work, a timetable clash) are usually reported verbally or on paper. Nobody knows who is responsible, whether the issue was already reported, or whether anything happened after reporting it. This platform gives every complaint a ticket, sends it to the department that handles it, and lets the submitter follow its progress.

## Features

### For students and faculty

- Sign in with the university Google account.
- Submit a complaint with a title, description, category, location, and room. Category, location, room, and priority are filled in from the text while typing. Location is optional for website, online, or campus-wide issues.
- Similar open complaints are shown while typing, so an issue that is already reported can be spotted before submitting.
- Attach up to three images. They are compressed in the browser before upload.
- "My complaints" list with stat cards, filters, sorting, and a card, table, or compact view.
- Complaint page with images, status history, and replies from the department.
- Add an update, answer a request for more information, or withdraw a complaint.
- Campus issue board of open issues, without names or descriptions. "Affected too" marks an issue as shared.
- In-app notifications with a bell, an inbox, and an archive.
- Email notifications with the complaint details and a link, for submitters and department heads.

### For department heads and the superuser

- Dashboard scoped to the head's own department (the superuser sees all departments), with stat cards, search, filters, sorting, and pagination. Filter state lives in the URL, so a view can be bookmarked or shared.
- Complaint management page: change status, priority, and effort estimate, assign a staff member, forward to another department, add internal notes, and archive or restore.
- Reply to the submitter, with saved and suggested replies, or ask for more information.
- Staff ranked from least to most loaded when assigning.
- Resolve-first queue of the 20 open complaints that need attention most, with the reasons.
- Possible duplicates flagged, and linked to the original.
- Forwarded-out view of complaints sent to other departments.
- Insights: open work, staff workload, trends, and open complaints by category and location, with period reports that can be printed.
- Full audit trail: who changed what, when, and from which value to which.
- Conflict check: if two managers act on the same complaint, the second change is rejected instead of silently overwriting the first.

### For the superuser

- Manage department heads and staff, categories and locations, and user roles.

## Smart features

The platform reads what the submitter writes and fills in the rest. Suggestions appear live while typing, and the submitter can still adjust category, location, and room.

| Feature             | What it does                                                                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Category            | Suggested from the title and description. The title counts more than the description.                                                                                                           |
| Emergency detection | Reports describing an emergency (fire, smoke, a gas leak, an injury) are flagged as Safety automatically.                                                                                       |
| Department routing  | The department comes from the category. Submitters never pick a department.                                                                                                                     |
| Priority            | Set from how urgent the report reads, how many people it affects, and its category. Submitters don't choose it; department heads can change it.                                                 |
| Room                | Recognized in campus formats and normalized, so `ac103` or `room 103` becomes `AC-103`, and `lab 4` becomes `C-Lab 04`.                                                                         |
| Location            | Recognized from building names and common nicknames (canteen, gate, admin building, computer lab). Left empty, it is saved as "No specific place".                                              |
| Similar issues      | Open complaints that look like the one being typed are shown beside the form (see the rule below).                                                                                              |
| Image checks        | Each image is fingerprinted (SHA-256) and checked for camera data. Managers see the photo date and device, and whether the same image is attached to another complaint. GPS data is never read. |
| Duplicates          | Likely duplicates are flagged for department heads, who can link them to the original.                                                                                                          |
| Shared issues       | Priority rises one level at 5 and at 15 "Affected too" votes, never to Critical.                                                                                                                |
| Resolve first       | Open complaints are ranked by priority, age, people affected, and photo evidence.                                                                                                               |
| Staff suggestion    | The least loaded staff member is suggested, based on estimated effort.                                                                                                                          |

The same logic runs in the browser for live suggestions and on the server for the final values, so department and priority can't be changed from the browser.

### Similar issues: matching rule

Only open complaints (Pending or In progress) in the **same category and location**, not archived, and submitted in the **last 30 days** are compared.

| Step      | Rule                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Words     | Titles are split into words. Filler words (the, is, in, not) and numbers are dropped, and plurals are folded (chairs = chair). |
| Overlap   | Shared words divided by the word count of the shorter title.                                                                   |
| Same room | Adds 0.3 when both name the same room.                                                                                         |
| Match     | A score of 0.5 or more. The top three are shown, checked once typing pauses.                                                   |

| New title                  | Existing open complaint     | Result        |
| -------------------------- | --------------------------- | ------------- |
| AC not cooling in AC-103   | AC is not cooling (AC-103)  | Match         |
| Broken chairs in classroom | Chair broken                | Match         |
| AC not cooling             | Fan not working             | No match      |
| Whiteboard marker missing  | Fan not working (same room) | 0.3, no match |

Safety complaints are never shown to other users. Others see only the title, status, room, and age.

## AI features

An optional layer, turned on with `AI_FEATURES=on`. It suggests category and priority, drafts a clearer description on request, and writes a one-line summary for department heads. If it is off or fails, the smart features above take over. Email addresses, IDs, and phone numbers are removed from text before it is sent to the model.

## Roles

| Role            | Access                                    |
| --------------- | ----------------------------------------- |
| Student         | Submit and track own complaints           |
| Faculty         | Same as Student                           |
| Department head | Manage complaints of their own department |
| Superuser       | Manage all complaints and departments     |

Identity comes from the university's Google accounts. New accounts become Student when the email matches a student pattern, otherwise Faculty. Department heads are matched by the head email stored on each department, the superuser is set in server configuration, and the superuser can change roles.

## Pages

| #   | Page                     | Route                          | Status |
| --- | ------------------------ | ------------------------------ | ------ |
| 1   | Sign in                  | `/sign-in`                     | Done   |
| 2   | Access restricted        | `/access-restricted`           | Done   |
| 3   | My complaints            | `/complaints`                  | Done   |
| 4   | Submit a complaint       | `/complaints/new`              | Done   |
| 5   | Complaint detail         | `/complaints/CMP-xxxxx`        | Done   |
| 6   | Department dashboard     | `/manage`                      | Done   |
| 7   | Complaint management     | `/manage/complaints/CMP-xxxxx` | Done   |
| 8   | Departments and staff    | `/manage/departments`          | Done   |
| 9   | Insights and reports     | `/manage/insights`             | Done   |
| 10  | Resolve first            | `/manage/resolve-first`        | Done   |
| 11  | Forwarded out            | `/manage/forwarded`            | Done   |
| 12  | Categories and locations | `/manage/categories`           | Done   |
| 13  | Users and roles          | `/manage/users`                | Done   |
| 14  | Campus issue board       | `/board`                       | Done   |
| 15  | Notifications            | `/notifications`               | Done   |

There are also branded "not found" and error pages.

## Design documents

The diagrams below are written in Mermaid and render on GitHub. The same diagrams are also saved as images, along with the wireframes, in case Mermaid does not load.

| Document                                     | File                                                                                            |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Use cases                                    | [docs/diagrams/use-cases.png](docs/diagrams/use-cases.png)                                      |
| Business flow                                | [docs/diagrams/business-flow.png](docs/diagrams/business-flow.png)                              |
| Complaint lifecycle                          | [docs/diagrams/complaint-lifecycle.png](docs/diagrams/complaint-lifecycle.png)                  |
| Database schema (ERD)                        | [docs/diagrams/erd.png](docs/diagrams/erd.png)                                                  |
| Database schema, keys and relationships only | [docs/diagrams/erd-keys.png](docs/diagrams/erd-keys.png)                                        |
| Architecture                                 | [docs/diagrams/architecture.png](docs/diagrams/architecture.png)                                |
| Wireframes (initial design)                  | [docs/wireframes.pdf](docs/wireframes.pdf)                                                      |
| Wireframes, editable (Excalidraw)            | [Open in Excalidraw](https://excalidraw.com/#json=lqI_9PrXne-Kxs84WJ54m,MohwG_GjP2L7FZWyO9-vdQ) |

## Use cases

```mermaid
flowchart LR
    SF(["Student or Faculty"])
    DH(["Department head"])
    SU(["Superuser"])

    subgraph Platform["University Complaint and Issue Tracking Platform"]
        U1(["Sign in with Google"])
        U2(["Submit a complaint"])
        U3(["Track, update, or withdraw"])
        U4(["View campus board and mark affected"])
        U5(["View notifications"])
        U6(["View dashboard and resolve-first queue"])
        U7(["Update status, priority, and effort"])
        U8(["Assign staff"])
        U9(["Forward to another department"])
        U10(["Reply, request information, or add notes"])
        U11(["Link duplicates and review images"])
        U12(["Archive or restore"])
        U13(["View insights and reports"])
        U14(["Manage departments, staff, categories, locations, and roles"])
    end

    SF --- U1
    SF --- U2
    SF --- U3
    SF --- U4
    SF --- U5
    DH --- U6
    DH --- U7
    DH --- U8
    DH --- U9
    DH --- U10
    DH --- U11
    DH --- U12
    DH --- U13
    SU -. "inherits" .-> DH
    SU --- U14
```

Department heads and the superuser can also submit and track their own complaints. The superuser does everything a department head does, across all departments.

## Business flow

```mermaid
flowchart TD
    A["User opens the platform"] --> B["Sign in with Google"]
    B --> C{"University email?"}
    C -- No --> D["Access restricted page"]
    C -- Yes --> E["Role assigned: Student, Faculty, Department head, or Superuser"]
    E --> F["Submit a complaint"]
    F --> G["Smart features suggest category, location, room, and priority while typing"]
    G --> G2["Similar open complaints shown, images attached"]
    G2 --> H["Server validates input and recomputes department and priority"]
    H --> I["Ticket created and routed to the department, audit log written"]
    I --> J["Submitter tracks status, answers requests, or withdraws"]
    I --> K["Department head sees it on the dashboard"]
    K --> L{"Right department?"}
    L -- No --> M["Forward to another department with a reason"]
    M --> K
    L -- Yes --> N["Assign staff, set In progress, reply or ask for more information"]
    N --> O["Resolved"]
    O --> P["Archived"]
```

## Complaint lifecycle

```mermaid
stateDiagram-v2
    state "In progress" as InProgress
    [*] --> Pending: Submitted
    Pending --> InProgress: Head starts work
    InProgress --> Resolved: Issue fixed
    Pending --> Resolved: Fixed directly
    InProgress --> Resolved: Withdrawn by submitter
    Pending --> Resolved: Withdrawn by submitter
    Resolved --> InProgress: Reopened
    Resolved --> Archived: Archived by head
    Archived --> Resolved: Restored
```

## Database schema (ERD)

PostgreSQL, managed with Prisma. Schema files are in `prisma/`.

```mermaid
erDiagram
    User {
        string id PK
        string clerkId UK
        string name
        string email UK
        UserRole role
        string departmentId FK "set for department heads"
        datetime createdAt
        datetime updatedAt
    }
    Department {
        string id PK
        string name UK
        string headName
        string headEmail UK
    }
    Category {
        string id PK
        string name UK
        string description
        int baseEffortMinutes
        string departmentId FK
    }
    Location {
        string id PK
        string name UK
    }
    StaffMember {
        string id PK
        string name
        string email UK
        boolean isActive
        string departmentId FK
        datetime createdAt
    }
    Complaint {
        string id PK
        int ticketNumber UK
        string title
        string description
        Priority priority
        ComplaintStatus status
        string locationDetail "room"
        string aiSummary
        int estimatedEffortMinutes
        int affectedCount
        string categoryId FK
        string locationId FK
        string submittedById FK
        string departmentId FK
        string assignedStaffId FK
        string duplicateOfId FK
        datetime assignedAt
        datetime resolvedAt
        datetime infoRequestedAt
        datetime withdrawnAt
        datetime archivedAt
        datetime createdAt
        datetime updatedAt
    }
    Attachment {
        string id PK
        string url
        string fileName
        string mimeType
        int sizeBytes
        string sha256
        boolean hasCameraExif
        string cameraModel
        datetime takenAt
        string complaintId FK
        datetime createdAt
    }
    AuditLog {
        string id PK
        AuditAction action
        string fromValue
        string toValue
        string note
        string complaintId FK
        string performedById FK
        string fromDepartmentId FK
        string toDepartmentId FK
        datetime createdAt
    }
    Notification {
        string id PK
        NotificationType type
        string message
        string userId FK
        string complaintId FK
        datetime readAt
        datetime archivedAt
        datetime createdAt
    }
    SavedReply {
        string id PK
        string title
        string body
        string userId FK
        datetime createdAt
    }
    AffectedVote {
        string id PK
        string complaintId FK
        string userId FK
        datetime createdAt
    }

    Department ||--o{ Category : "owns"
    Department ||--o{ StaffMember : "employs"
    Department |o--o{ User : "headed by"
    Department |o--o{ Complaint : "handles"
    Category ||--o{ Complaint : "classifies"
    Location ||--o{ Complaint : "located at"
    User ||--o{ Complaint : "submits"
    StaffMember |o--o{ Complaint : "assigned to"
    Complaint |o--o{ Complaint : "possible duplicate of"
    Complaint ||--o{ Attachment : "has"
    Complaint ||--o{ AuditLog : "history"
    User ||--o{ AuditLog : "performs"
    Department |o--o{ AuditLog : "forwarded from or to"
    User ||--o{ Notification : "receives"
    Complaint |o--o{ Notification : "about"
    User ||--o{ SavedReply : "saves"
    User ||--o{ AffectedVote : "casts"
    Complaint ||--o{ AffectedVote : "receives"
```

### Fixed values

| Type              | Values                                                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User role         | Student, Faculty, Department head, Superuser                                                                                                                                     |
| Complaint status  | Pending, In progress, Resolved                                                                                                                                                   |
| Priority          | Low, Medium, High, Critical                                                                                                                                                      |
| Audit action      | Created, Status changed, Priority changed, Assigned, Staff assigned, Effort changed, Note added, Information requested, Submitter update, Withdrawn, Archived, Unarchived        |
| Notification type | Complaint received, Status changed, Forwarded, New department complaint, Critical alert, Reply added, Information requested, Submitter update, Complaint withdrawn, Affected too |

Images are stored in Vercel Blob. The `Attachment` table keeps each image's address, size, fingerprint, and camera flag.

## Architecture

```mermaid
flowchart TB
    U["Browser"] -- "Google sign-in" --> C["Clerk"]
    U -- "pages, forms" --> N["Next.js app on Vercel"]
    U -- "images" --> B["Vercel Blob"]
    N -- "session" --> C
    N -- "upload token" --> B
    N -- "Prisma" --> D[("PostgreSQL on Neon")]
    N -. "optional AI features" .-> G["Gemini"]
    N -. "notification emails" .-> M["Google Apps Script"]
```

Smart features run in two places: in the browser for live suggestions, and in the server actions for the values that are saved.

## Technology stack

| Layer          | Technology                                       |
| -------------- | ------------------------------------------------ |
| Framework      | Next.js 16 (App Router), React 19, TypeScript    |
| Styling and UI | Tailwind CSS v4, shadcn/ui (Radix), Lucide icons |
| Database       | PostgreSQL on Neon                               |
| ORM            | Prisma 7                                         |
| Authentication | Clerk (Google sign-in, university accounts only) |
| Image storage  | Vercel Blob                                      |
| Validation     | Zod                                              |
| AI (optional)  | Gemini                                           |
| Email          | Google Apps Script (MailApp)                     |
| Hosting        | Vercel                                           |

## Project structure

| Folder            | Contents                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `public/`         | Images used in notification emails                                                         |
| `research/`       | Machine learning baselines and results for the research work                               |
| `docs/`           | Diagram images and wireframes                                                              |
| `prisma/`         | Database schema (split into files) and migrations                                          |
| `scripts/`        | Reference data, synthetic demo data, and cleanup scripts                                   |
| `src/ai/`         | Optional AI layer                                                                          |
| `src/actions/`    | Server actions for submitting and managing complaints                                      |
| `src/app/`        | Pages and routes (App Router), including the image upload route                            |
| `src/automation/` | Smart features: category, priority, room, location, department routing, and similar issues |
| `src/db/`         | Database queries                                                                           |
| `src/email/`      | Notification emails and the Google Apps Script that sends them                             |
| `src/schemas/`    | Input validation                                                                           |
| `src/ui/common/`  | Base UI components                                                                         |
| `src/ui/shared/`  | Complaint, department, and layout components                                               |
| `src/ui/manage/`  | Department dashboard and management components                                             |
| `src/utils/`      | Helpers for dates, tickets, roles, sign-in rules, and image preparation                    |
| `src/proxy.ts`    | Authentication middleware                                                                  |

## Running locally

Requirements: Node.js 24, a PostgreSQL database (Neon works), a Clerk application with Google sign-in, and a Vercel Blob store (public).

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file with these variables:

   | Variable                                       | Purpose                                             |
   | ---------------------------------------------- | --------------------------------------------------- |
   | `DATABASE_URL`                                 | Direct database connection (Prisma CLI and scripts) |
   | `DATABASE_URL_POOLED`                          | Pooled database connection (app)                    |
   | `CHECKPOINT_DISABLE`                           | `1` (turns off Prisma CLI telemetry)                |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`            | Clerk publishable key                               |
   | `CLERK_SECRET_KEY`                             | Clerk secret key                                    |
   | `NEXT_PUBLIC_CLERK_TELEMETRY_DISABLED`         | `1` (turns off Clerk telemetry)                     |
   | `NEXT_PUBLIC_CLERK_SIGN_IN_URL`                | `/sign-in`                                          |
   | `NEXT_PUBLIC_CLERK_SIGN_UP_URL`                | `/sign-in`                                          |
   | `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL` | `/auth/continue`                                    |
   | `NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL` | `/auth/continue`                                    |
   | `UNIVERSITY_EMAIL_DOMAIN`                      | Allowed email domain, for example `iqra.edu.pk`     |
   | `SUPERUSER_EMAILS`                             | Comma-separated superuser emails                    |
   | `BLOB_READ_WRITE_TOKEN`                        | Vercel Blob token for image uploads                 |
   | `GEMINI_API_KEY`                               | Gemini API key for the AI layer (optional)          |
   | `AI_FEATURES`                                  | `on` enables the AI features (optional)             |
   | `EMAIL_SCRIPT_URL`                             | Apps Script web app URL (optional, for email)       |
   | `EMAIL_SCRIPT_SECRET`                          | Secret shared with the script (optional)            |
   | `APP_URL`                                      | Site address used in email links (optional)         |

3. Apply migrations, generate the client, and load reference data:
   ```bash
   npm run db:migrate
   npm run db:generate
   npm run db:seed
   ```
4. Optional: load synthetic demo data (default 10,000 complaints over 180 days):
   ```bash
   npm run db:seed:demo -- --count 5000
   ```
   Remove it again with `npm run db:seed:clear` (only synthetic rows are deleted).
5. Optional, for email: create a Google Apps Script project from `src/email/apps-script.gs`, add a `SECRET` script property, and deploy it as a web app that runs as you, with access set to "Anyone".
6. Start the app:
   ```bash
   npm run dev
   ```

## Sprints

Work is planned in eight two-week sprints. Live progress, issues, and dates are on the [project board](https://github.com/users/DanialZahid/projects/2).

| Sprint | Weeks    | Goal                               |
| ------ | -------- | ---------------------------------- |
| 1      | 1 to 2   | Project setup and authentication   |
| 2      | 3 to 4   | Complaint submission and tracking  |
| 3      | 5 to 6   | Department dashboard               |
| 4      | 7 to 8   | Notifications and smart assignment |
| 5      | 9 to 10  | Image checks and insights          |
| 6      | 11 to 12 | AI-assisted features               |
| 7      | 13 to 14 | Testing and refinement             |
| 8      | 15 to 16 | Documentation and final delivery   |

## Roadmap

| Feature                                                         | Status |
| --------------------------------------------------------------- | ------ |
| Similar open issues shown while typing a complaint              | Done   |
| Image attachments with camera data and reused-image checks      | Done   |
| Photo date and device check                                     | Done   |
| Insights page with period reports                               | Done   |
| Possible duplicates flagged and linked                          | Done   |
| Campus issue board                                              | Done   |
| "Affected too" votes with automatic priority escalation         | Done   |
| Submitter updates, withdrawal, and visible replies              | Done   |
| Request more information from the submitter                     | Done   |
| Departments, staff, categories, locations, and roles management | Done   |
| Staff workload and least-loaded assignment                      | Done   |
| Resolve-first queue                                             | Done   |
| In-app notifications                                            | Done   |
| AI description drafting and category and priority suggestion    | Done   |
| Email notifications                                             | Done   |

## License

© 2026 Danial Zahid. All rights reserved. The code is public for academic review only. See [LICENSE](LICENSE).
