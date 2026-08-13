# Bride Management - End-to-End Process Documentation

**URL**: `http://localhost:3000/admin/brides`

## Table of Contents
1. [System Architecture Overview](#system-architecture-overview)
2. [Complete Login Flow](#complete-login-flow)
3. [Accessing Bride Management Dashboard](#accessing-bride-management-dashboard)
4. [Viewing Bride Profiles (List)](#viewing-bride-profiles-list)
5. [Viewing Individual Bride Profile](#viewing-individual-bride-profile)
6. [Creating New Bride Profile](#creating-new-bride-profile)
7. [Editing Bride Profile](#editing-bride-profile)
8. [Deleting Bride Profile](#deleting-bride-profile)
9. [Database Schema - Profiles Table](#database-schema---profiles-table)
10. [API Endpoints Reference](#api-endpoints-reference)
11. [Frontend Component Hierarchy](#frontend-component-hierarchy)
12. [Data Flow Diagram](#data-flow-diagram)

---

## System Architecture Overview

The Community Matrimony system follows a **monorepo architecture** with:

- **Frontend Layer**: Next.js 13+ (React-based) application at `apps/web/`
- **Backend Service Layer**: FastAPI microservice at `services/auth-service/`
- **Database Layer**: PostgreSQL database
- **Authentication**: JWT-based token authentication with access and refresh tokens
- **Communication**: RESTful API with JSON payloads
- **RBAC**: Role-Based Access Control with permission checks

### Key Components for Bride Management

- **Frontend Page**: `apps/web/app/admin/brides/page.tsx`
- **Frontend Components**: `apps/web/components/admin/profiles/`
- **API Client**: `apps/web/lib/api/profiles.ts`
- **Backend API Router**: `services/auth-service/app/api/v1/profiles.py`
- **Backend Service**: `services/auth-service/app/services/profile_service.py`
- **Database Model**: `services/auth-service/app/models/profile.py`
- **Database Table**: `profiles` in PostgreSQL

---

## Complete Login Flow

### Step 1: User navigates to login page

- Admin opens browser and goes to `http://localhost:3000/login`
- Frontend loads: `apps/web/app/login/page.tsx`
- Login form displays with fields for email/username and password

### Step 2: Admin enters credentials

- Admin enters their email (or username) and password
- Admin clicks "Login" button
- Form validation runs on the client side (email format, password length)

### Step 3: Frontend submits login request

- Frontend calls login function from `apps/web/lib/api/auth.ts`
- **HTTP Request Details**:
  - **Method**: `POST`
  - **Endpoint**: `/api/v1/auth/login`
  - **Base URL**: `http://localhost:8001` (Auth Service)
  - **Payload**:
    ```json
    {
      "email": "admin@example.com",
      "password": "securePassword123"
    }
    ```

### Step 4: Backend validates credentials

- Auth Service receives the login request at `services/auth-service/app/api/v1/auth.py`
- **Validation Steps**:
  - Checks if user exists in `users` table with matching email
  - Verifies password hash matches using cryptographic comparison
  - Validates user account is active (not disabled)
  - Checks user has proper admin role (e.g., "super_admin", "community_admin", "moderator")

### Step 5: Backend generates JWT tokens

- If credentials are valid, ProfileService generates:
  - **Access Token**: Short-lived JWT token (15 minutes default)
    - Contains: user ID, email, roles, permissions
    - Used to authenticate API requests
  - **Refresh Token**: Long-lived token (7 days default)
    - Stored securely in HTTP-only cookie
    - Used to obtain new access tokens when they expire

### Step 6: Backend returns tokens to frontend

- **HTTP Response** (200 OK):
  ```json
  {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "admin@example.com",
      "roles": ["super_admin"],
      "permissions": ["profiles:read", "profiles:manage", "...]
    }
  }
  ```

### Step 7: Frontend stores tokens

- **Access Token**: Stored in memory (in Zustand store at `apps/web/lib/stores/auth-store.ts`)
- **Refresh Token**: Stored in browser's localStorage for session persistence
- Auth store state is updated with user info and permissions

### Step 8: Frontend redirects to dashboard

- Admin is redirected to `http://localhost:3000/admin` (admin dashboard)
- All subsequent API calls include the access token in the Authorization header
- If access token expires, frontend automatically refreshes it using the refresh token

---

## Accessing Bride Management Dashboard

### Step 1: Admin clicks on Bride Management menu

- Admin is logged in and viewing the admin dashboard
- Admin looks for left sidebar navigation menu
- Admin clicks on **"Bride Management"** link (from `apps/web/lib/admin/nav-config.ts`)
- Navigation href: `/admin/brides`

### Step 2: Frontend routes to bride management page

- Next.js router navigates to `/admin/brides`
- Page component loads: `apps/web/app/admin/brides/page.tsx`
- **Component hierarchy**:
  - Page wrapper with breadcrumb navigation showing "Bride Management"
  - Calls `ProfileManagementView` component with `gender="bride"` prop
  - All child components render within this main view

### Step 3: Frontend prepares to load data

- Component state is initialized (empty profiles array, loading state, etc.)
- Component mounts and `useEffect` hook triggers data loading
- Loading indicator shows to the user

---

## Viewing Bride Profiles (List)

### Step 1: Frontend requests profiles list

- Component calls `listProfiles()` function from `apps/web/lib/api/profiles.ts`
- **Function Call**:
  - Passes parameter: `{ profile_type: "bride" }`
  - Can also include filters: community, district, place, status, search query

- **HTTP Request Details**:
  - **Method**: `GET`
  - **Endpoint**: `/api/v1/profiles`
  - **Base URL**: `http://localhost:8001` (Auth Service)
  - **Query Parameters**:
    ```
    ?profile_type=bride&community=&district=&place=&status=&search=
    ```
  - **Headers**:
    ```
    Authorization: Bearer <access_token>
    Content-Type: application/json
    ```

### Step 2: Backend receives and validates request

- Auth Service API router at `services/auth-service/app/api/v1/profiles.py` handles the request
- **Middleware executes**:
  - **Authentication Check**: Verifies JWT token in Authorization header
    - Extracts user ID and roles from token
    - Validates token signature and expiration
  - **Permission Check**: `require_permission("profiles:read")`
    - Confirms user has permission to read profiles
    - Checks RBAC role and permission assignments

### Step 3: ProfileService filters profiles by scope

- Backend calls `ProfileService.list_profiles()` method
- **Scope Filtering Logic**:
  - If user is **unscoped** (super_admin):
    - Can see ALL bride profiles in the system
    - No community/district/place restrictions
  - If user is **scoped** (community_admin):
    - Can only see profiles where:
      - `profile.community == current_user.community`
      - `profile.district == current_user.district`
    - Access is automatically restricted
- **Additional Filters Applied**:
  - `profile_type = "bride"`
  - `status` filter (if provided): pending_approval, approved, rejected
  - `search` filter (if provided): searches name, profile_code, place
  - `community`, `district`, `place` filters

### Step 4: Database query executes

- ProfileService uses `ProfileRepository` to query PostgreSQL
- **SQL Query** (conceptual):
  ```
  SELECT 
    id, profile_code, profile_type, status, name, 
    mobile_number, email, community, district, place,
    religion, occupation, created_at
  FROM profiles
  WHERE profile_type = 'bride'
    AND (community = ? OR current_user_is_unscoped)
    AND (district = ? OR current_user_is_unscoped)
    AND (status = ? OR status_filter_not_provided)
    AND (name ILIKE ? OR search_not_provided)
  ORDER BY created_at DESC
  LIMIT 100;
  ```

### Step 5: Database returns results

- PostgreSQL returns list of matching bride profiles
- Each row contains:
  - Profile ID (UUID)
  - Profile Code (CMB + timestamp, e.g., "CMB20240515...")
  - Name
  - Contact info (mobile, email)
  - Status (pending_approval, approved, rejected)
  - Location info (community, district, place)
  - Professional info (occupation)
  - Creation date

### Step 6: Backend converts to API response

- ProfileService converts database rows to `ProfileListItem` schema objects
- Response payload contains array of profiles:
  ```json
  [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "profile_code": "CMB1620241505",
      "profile_type": "bride",
      "status": "approved",
      "name": "Priya Kumar",
      "mobile_number": "+91-9876543210",
      "email": "priya@example.com",
      "community": "Tamil",
      "district": "Chennai",
      "place": "Mylapore",
      "religion": "Hindu",
      "occupation": "Software Engineer",
      "created_at": "2024-05-15T10:30:00Z"
    },
    { ... more profiles ... }
  ]
  ```

### Step 7: Frontend receives and displays list

- API client receives response (status 200)
- Response interceptor checks for authentication errors
- Component updates state with profile list
- Loading indicator disappears
- UI renders table with profiles:
  - **Columns**: Profile ID, Name, Phone, Email, Status, Community, Occupation, Actions
  - **Row Actions**: View, Edit, Delete buttons
  - **Pagination**: Shows 10 profiles per page with navigation
  - **Filtering**: Filter buttons for community, religion, education, occupation, status
  - **Search**: Search box to find profiles by name or ID

---

## Viewing Individual Bride Profile

### Step 1: Admin clicks "View" action on a profile row

- Admin clicks the **"View"** or **"Eye"** icon for a specific bride profile
- Frontend navigates to `/admin/brides/{profile_id}`
- Page component loads: `apps/web/app/admin/brides/[id]/page.tsx`

### Step 2: Frontend fetches full profile details

- Component extracts profile ID from URL params
- Calls `getProfile(id)` function from `apps/web/lib/api/profiles.ts`
- **HTTP Request Details**:
  - **Method**: `GET`
  - **Endpoint**: `/api/v1/profiles/{profile_id}`
  - **Base URL**: `http://localhost:8001`
  - **Headers**: Authorization Bearer token

### Step 3: Backend validates access

- Auth Service receives GET request
- **Permission Check**: `require_permission("profiles:read")`
  - Confirms user can read profiles
- **Scope Check**: `_assert_in_scope()`
  - Verifies profile is within user's community/district scope
  - If scoped admin tries to access another community's profile: returns 403 Forbidden

### Step 4: Database query for full profile

- ProfileRepository queries complete profile record
- **SQL Query**:
  ```
  SELECT * FROM profiles WHERE id = ?
  ```

### Step 5: Backend returns complete profile data

- Response includes ALL profile fields:
  - **Basic Info**: Name, DOB, height, weight, marital status
  - **Religious Info**: Religion, caste, sub_caste, gothram, rasi, nakshatra, mother_tongue
  - **Contact**: Mobile, alternate mobile, email, address, state, pincode
  - **Education**: Qualification, college, university
  - **Career**: Occupation, company, designation, annual income, work location
  - **Family**: Father/mother name and occupation, siblings count, family type/status, native place
  - **Partner Preferences**: Age range, height, education, occupation, community, religion, marital status, country, state
  - **Media**: Profile picture URL, cover photo URL, biodata PDF URL, horoscope PDF URL
  - **Metadata**: Profile code, status, created/updated dates, created by

### Step 6: Frontend displays detailed profile

- Component renders `ProfileDetailView` with full profile data
- **Sections Displayed**:
  - Profile header with name and photo
  - Personal information section
  - Educational and career details
  - Family background
  - Partner preferences
  - Status badges (approved, pending, rejected)
  - Edit and Delete action buttons

---

## Creating New Bride Profile

### Step 1: Admin clicks "Create New Bride Profile" button

- Admin is on Bride Management list page
- Clicks **"+ Create New"** button at the top
- Frontend navigates to `/admin/brides/new`
- Page component loads: `apps/web/app/admin/brides/new/page.tsx`
- Component renders: `ProfileWizard` form component

### Step 2: Admin fills out multi-step form

- **Form displays steps** (from ProfileWizard):
  1. **Basic Information**: Name (required), DOB, height, weight, marital status
  2. **Religious Details**: Religion, caste, sub_caste, gothram, rasi, nakshatra, mother_tongue
  3. **Contact Information**: Mobile (required), alternate mobile, email (required), address, state, pincode
  4. **Education**: Qualification, college, university
  5. **Career**: Occupation, company, designation, annual income, work location
  6. **Family Details**: Parents' names/occupations, siblings count, family type, native place
  7. **Partner Preferences**: Age range, height, education, occupation, community, religion
  8. **Login Credentials** (required):
     - Email: For the profile owner's login account
     - Password: Minimum 8 characters
     - Profile Type: "bride" (auto-filled)
  9. **Location Scope** (optional, only if admin is unscoped):
     - Community
     - District
     - Place

- Admin fills form fields progressively through steps
- Can go back and edit previous steps
- Form validates required fields before allowing next step

### Step 3: Admin submits profile creation form

- Clicks **"Create Profile"** button on final step
- Frontend collects all form data into payload
- Calls `createProfile(payload)` function from `apps/web/lib/api/profiles.ts`

### Step 4: Frontend sends create request to backend

- **HTTP Request Details**:
  - **Method**: `POST`
  - **Endpoint**: `/api/v1/profiles`
  - **Base URL**: `http://localhost:8001`
  - **Headers**: 
    ```
    Authorization: Bearer <access_token>
    Content-Type: application/json
    ```
  - **Request Body**:
    ```json
    {
      "profile_type": "bride",
      "name": "Priya Kumar",
      "date_of_birth": "1995-06-15",
      "height": "5'5\"",
      "weight": "55 kg",
      "marital_status": "Single",
      "mother_tongue": "Tamil",
      "religion": "Hindu",
      "caste": "Iyer",
      "sub_caste": "Iyer",
      "gothram": "Vatsa",
      "rasi": "Rishabha",
      "nakshatra": "Rohini",
      "mobile_number": "+91-9876543210",
      "alternate_mobile": "+91-9876543211",
      "email": "priya@example.com",
      "address": "123 Street, Tamil Nadu",
      "state": "Tamil Nadu",
      "pincode": "600000",
      "highest_qualification": "Bachelor of Technology",
      "college": "Anna University",
      "university": "Anna University",
      "occupation": "Software Engineer",
      "company": "Tech Corp",
      "designation": "Senior Engineer",
      "annual_income": "800000",
      "work_location": "Chennai",
      "father_name": "Kumar",
      "mother_name": "Lakshmi",
      "father_occupation": "Retired",
      "mother_occupation": "Homemaker",
      "brothers_count": 1,
      "sisters_count": 0,
      "family_type": "Nuclear",
      "family_status": "Middle Class",
      "native_place": "Madurai",
      "partner_age_range": "28-35",
      "partner_height": "5'10\"-6'",
      "partner_education": "Bachelor's or higher",
      "partner_occupation": "Software/IT Professional",
      "partner_community": "Tamil",
      "partner_religion": "Hindu",
      "partner_marital_status": "Single",
      "partner_country": "India",
      "partner_state": "Tamil Nadu",
      "password": "SecurePassword123!",
      "community": "Tamil",
      "district": "Chennai",
      "place": "Mylapore"
    }
    ```

### Step 5: Backend validates request

- Auth Service receives POST request at profiles endpoint
- **Permission Check**: `require_permission("profiles:manage")`
  - Confirms user can create/manage profiles
- **Input Validation**:
  - Validates all required fields are present (profile_type, name, email, password, mobile_number)
  - Validates email format
  - Validates password length (minimum 8 characters)
  - Validates profile_type is "bride" or "groom"

### Step 6: Backend checks for duplicates

- **Checks in Users table**:
  - Verifies email is unique: `get_by_email(payload.email)`
  - Verifies phone number is unique: `get_by_phone(payload.mobile_number)`
  - Returns 409 Conflict if duplicate found

### Step 7: Backend creates profile owner account

- ProfileService creates a new User account for the profile owner:
  - **User Details**:
    - Email: From payload
    - Phone: From mobile_number
    - Password: Hashed using bcrypt algorithm
    - Role: "user" (default user role, not admin)
  - **User is saved to database**: `users` table
  - **RBAC Assignment**:
    - Fetches default role for "user" role
    - Assigns this role to the new user via `user_roles` junction table
    - User now has permissions to view/edit their own profile

### Step 8: Backend generates profile code

- ProfileService calls `_generate_profile_code(profile_type)`
- **Code Generation Logic**:
  - Prefix: "CMB" (Community Matrimony Bride)
  - Suffix: Last 8 digits of current timestamp in milliseconds
  - Example: "CMB1620241505" (unique per profile)

### Step 9: Backend determines scope

- **If creating admin is scoped** (has community/district assigned):
  - Profile's scope is set from admin's scope
  - Ignores any community/district in request payload
- **If creating admin is unscoped** (super_admin):
  - Profile's scope is set from request payload
  - Can create profiles for any community/district

### Step 10: Backend saves profile to database

- ProfileService creates Profile record with:
  - **Generated Fields**:
    - `id`: New UUID
    - `profile_code`: Generated CMB code
    - `created_by`: Current admin's user ID
    - `user_id`: Profile owner's user ID (just created)
    - `created_at`: Current timestamp
    - `updated_at`: Current timestamp
    - `status`: "pending_approval" (default)
  - **Scoped Fields**:
    - `community`: From admin's scope or payload
    - `district`: From admin's scope or payload
    - `place`: From payload (or admin's place)
  - **All form fields**: Populated from request payload
  - **Profile type**: "bride"

- **SQL INSERT** (conceptual):
  ```
  INSERT INTO profiles (
    id, profile_code, profile_type, status,
    created_by, user_id, community, district, place,
    name, date_of_birth, height, weight, ... [all fields],
    created_at, updated_at
  ) VALUES (?, ?, 'bride', 'pending_approval', ?, ?, ?, ?, ?, ?, ... [values])
  ```

### Step 11: Backend commits transaction

- Database transaction is committed
- Profile is permanently saved to `profiles` table
- Associated user account is saved to `users` table
- Role assignment is saved to `user_roles` table

### Step 12: Backend returns success response

- **HTTP Response** (201 Created):
  ```json
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "profile_code": "CMB1620241505",
    "profile_type": "bride",
    "status": "pending_approval",
    "name": "Priya Kumar",
    "email": "priya@example.com",
    "mobile_number": "+91-9876543210",
    "community": "Tamil",
    "district": "Chennai",
    "created_at": "2024-05-15T10:30:00Z",
    ... [all fields]
  }
  ```

### Step 13: Frontend displays success and redirects

- Toast notification shows: "Bride profile created successfully!"
- Frontend redirects to `/admin/brides/{profile_id}` to view the new profile
- Admin can now see the newly created profile with "pending_approval" status

---

## Editing Bride Profile

### Step 1: Admin clicks "Edit" action on a profile

- Admin is viewing bride profile list or detail view
- Clicks **"Edit"** or **"Pencil"** icon
- Frontend navigates to `/admin/brides/{profile_id}/edit`
- Page component loads: `apps/web/app/admin/brides/[id]/edit/page.tsx`

### Step 2: Frontend fetches current profile data

- Component extracts profile ID from URL
- Calls `getProfile(id)` to fetch current profile data (same as detail view)
- Form pre-populates with existing values

### Step 3: Admin modifies profile fields

- Edit form displays with all current values filled in
- Admin can modify any field:
  - Name, DOB, height, weight, marital status
  - Religious details, contact info
  - Education, career information
  - Family details, partner preferences
  - Most importantly: **Status can be changed** (pending_approval → approved/rejected)
- **Note**: Profile type, community, district cannot be edited (set at creation)

### Step 4: Admin submits edited profile

- Admin clicks **"Save Changes"** button
- Frontend collects changed fields into payload
- Calls `updateProfile(profileId, payload)` function

### Step 5: Frontend sends update request

- **HTTP Request Details**:
  - **Method**: `PATCH` (partial update)
  - **Endpoint**: `/api/v1/profiles/{profile_id}`
  - **Base URL**: `http://localhost:8001`
  - **Headers**: Authorization Bearer token
  - **Request Body**: Only includes changed fields
    ```json
    {
      "name": "Priya Kumar Updated",
      "status": "approved",
      "annual_income": "1000000",
      "occupation": "Senior Software Architect"
    }
    ```

### Step 6: Backend validates update request

- Auth Service receives PATCH request
- **Permission Check**: `require_permission("profiles:manage")`
  - Confirms user can edit profiles
- **Scope Check**: Profile must be in user's scope
  - Scoped admin can only edit profiles in their community/district
- **Field Validation**:
  - Validates email uniqueness (if email is being changed)
  - Validates phone uniqueness (if phone is being changed)
  - Validates status is valid: pending_approval, approved, rejected

### Step 7: Backend updates profile record

- ProfileService calls `profile_repository.update(profile_id, payload)`
- **SQL UPDATE** (conceptual):
  ```
  UPDATE profiles SET
    name = ?,
    status = ?,
    annual_income = ?,
    occupation = ?,
    updated_at = NOW(),
    updated_by = ?
  WHERE id = ?
  ```

### Step 8: Backend commits and returns updated profile

- Transaction is committed
- Backend returns updated profile with new values
- **Most common edit**: Status change from "pending_approval" to "approved"

### Step 9: Frontend displays success and updates view

- Toast notification shows: "Profile updated successfully!"
- Profile view/list refreshes with updated data
- Status badges reflect new approval status

---

## Deleting Bride Profile

### Step 1: Admin initiates profile deletion

- Admin is viewing bride profile or list
- Clicks **"Delete"** or **"Trash"** icon
- Confirmation dialog appears: "Are you sure? This action cannot be undone."
- Admin confirms deletion

### Step 2: Frontend sends delete request

- **HTTP Request Details**:
  - **Method**: `DELETE`
  - **Endpoint**: `/api/v1/profiles/{profile_id}`
  - **Base URL**: `http://localhost:8001`
  - **Headers**: Authorization Bearer token
  - No request body

### Step 3: Backend validates deletion

- Auth Service receives DELETE request
- **Permission Check**: `require_permission("profiles:manage")`
- **Scope Check**: Profile must be in user's scope

### Step 4: Backend deletes profile

- ProfileService calls `profile_repository.delete(profile_id)`
- **SQL DELETE** (conceptual):
  ```
  DELETE FROM profiles WHERE id = ?
  ```
- Note: Associated User account (profile owner) is NOT deleted (separate lifecycle)
- Cascade delete: On delete, `updated_by` foreign key sets to NULL (ondelete="SET NULL")

### Step 5: Backend returns success

- **HTTP Response**: 204 No Content (successful deletion)

### Step 6: Frontend removes from list and notifies user

- Toast notification shows: "Profile deleted successfully!"
- Profile is removed from the list view
- If viewing detail page, redirects back to list

---

## Database Schema - Profiles Table

### PostgreSQL Table: `profiles`

**Purpose**: Stores all bride and groom matrimony profiles with complete personal and preference information

**Primary Key**: `id` (UUID)

**Indexes**:
- `profile_code` (unique): For quick lookups by profile code (CMB/CMG)
- `user_id` (unique): Links to owner's user account
- `community`, `district`: For scope-based filtering
- `mobile_number`, `email`: For duplicate checking

### Column Details

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| **id** | UUID | PRIMARY KEY | Unique profile identifier |
| **profile_code** | VARCHAR(20) | UNIQUE, NOT NULL | Human-readable code (CMB1620241505) |
| **profile_type** | VARCHAR(10) | NOT NULL | "bride" or "groom" |
| **status** | VARCHAR(20) | NOT NULL, DEFAULT 'pending_approval' | pending_approval, approved, rejected |
| **created_by** | UUID | FK → users.id, ON DELETE SET NULL | Admin who created this profile |
| **updated_by** | UUID | FK → users.id, ON DELETE SET NULL | Admin who last updated this profile |
| **user_id** | UUID | FK → users.id, UNIQUE | Profile owner's login account |
| **community** | VARCHAR(100) | NULLABLE, INDEXED | Community scope (Tamil, Telugu, etc.) |
| **district** | VARCHAR(100) | NULLABLE, INDEXED | District scope (Chennai, Bangalore, etc.) |
| **place** | VARCHAR(100) | NULLABLE | Place scope (Mylapore, etc.) |

### Basic Information Columns

| Column | Type | Purpose |
|--------|------|---------|
| name | VARCHAR(150) | Full name (required) |
| date_of_birth | DATE | Date of birth |
| height | VARCHAR(20) | Height (e.g., "5'5\"") |
| weight | VARCHAR(20) | Weight (e.g., "55 kg") |
| marital_status | VARCHAR(30) | Single, Widow, Divorced, etc. |
| mother_tongue | VARCHAR(50) | Native language |
| religion | VARCHAR(50) | Hindu, Christian, Muslim, etc. |
| caste | VARCHAR(50) | Caste/Community |
| sub_caste | VARCHAR(50) | Sub-caste details |
| gothram | VARCHAR(50) | Gothram (for Brahmins) |
| rasi | VARCHAR(50) | Rasi/Zodiac sign |
| nakshatra | VARCHAR(50) | Nakshatra/Star |

### Contact Information Columns

| Column | Type | Purpose |
|--------|------|---------|
| mobile_number | VARCHAR(20) | Primary phone number |
| alternate_mobile | VARCHAR(20) | Secondary phone number |
| email | VARCHAR(255) | Email address |
| address | VARCHAR(500) | Full residential address |
| state | VARCHAR(100) | State/Province |
| pincode | VARCHAR(10) | Postal code |

### Education & Career Columns

| Column | Type | Purpose |
|--------|------|---------|
| highest_qualification | VARCHAR(150) | Degree (B.Tech, M.Com, etc.) |
| college | VARCHAR(150) | College name |
| university | VARCHAR(150) | University name |
| occupation | VARCHAR(150) | Job type (Software Engineer, etc.) |
| company | VARCHAR(150) | Employer name |
| designation | VARCHAR(150) | Job title/designation |
| annual_income | VARCHAR(50) | Yearly income |
| work_location | VARCHAR(150) | City/location of work |

### Family Columns

| Column | Type | Purpose |
|--------|------|---------|
| father_name | VARCHAR(150) | Father's full name |
| mother_name | VARCHAR(150) | Mother's full name |
| father_occupation | VARCHAR(150) | Father's job/profession |
| mother_occupation | VARCHAR(150) | Mother's job/profession |
| brothers_count | INTEGER | Number of brothers |
| sisters_count | INTEGER | Number of sisters |
| family_type | VARCHAR(30) | Nuclear, Joint, Extended |
| family_status | VARCHAR(30) | Upper Class, Middle Class, Lower Middle |
| native_place | VARCHAR(150) | Hometown/native village |

### Partner Preference Columns

| Column | Type | Purpose |
|--------|------|---------|
| partner_age_range | VARCHAR(20) | Preferred age range (28-35) |
| partner_height | VARCHAR(30) | Preferred height range |
| partner_education | VARCHAR(150) | Preferred education level |
| partner_occupation | VARCHAR(150) | Preferred job type |
| partner_community | VARCHAR(50) | Preferred community/caste |
| partner_religion | VARCHAR(50) | Preferred religion |
| partner_marital_status | VARCHAR(30) | Preferred marital status |
| partner_country | VARCHAR(100) | Preferred country |
| partner_state | VARCHAR(100) | Preferred state/location |

### Media/Document Columns

| Column | Type | Purpose |
|--------|------|---------|
| profile_picture_url | VARCHAR(500) | URL to profile photo |
| cover_photo_url | VARCHAR(500) | URL to cover image |
| biodata_pdf_url | VARCHAR(500) | URL to biodata PDF |
| horoscope_pdf_url | VARCHAR(500) | URL to horoscope PDF |

### Timestamp Columns

| Column | Type | Purpose |
|--------|------|---------|
| created_at | TIMESTAMP | When profile was created |
| updated_at | TIMESTAMP | When profile was last updated |

**Note**: All columns except PK and FK have NULL constraints. Most fields are NULLABLE (optional) to accommodate incomplete profiles in "pending_approval" status.

---

## API Endpoints Reference

### Base URL
- **Development**: `http://localhost:8001/api/v1`
- **Environment Variable**: `NEXT_PUBLIC_AUTH_API_URL` (frontend)

### Authentication Endpoints

#### POST /auth/login
- **Purpose**: Admin login
- **Request**: `{ email, password }`
- **Response**: `{ access_token, refresh_token, user }`
- **Status Code**: 200 (success), 401 (invalid credentials)

#### POST /auth/refresh-token
- **Purpose**: Refresh expired access token
- **Request**: `{ refresh_token }`
- **Response**: `{ access_token, refresh_token }`
- **Status Code**: 200 (success), 401 (invalid token)

### Profile Endpoints

#### POST /profiles
- **Purpose**: Create new bride/groom profile
- **Permission Required**: `profiles:manage`
- **Request Body**: `ProfileCreateRequest` (all fields from form)
- **Response**: `ProfileResponse` (201 Created)
- **Errors**:
  - 400: Invalid input (missing required fields)
  - 409: Email or phone already exists
  - 403: Insufficient permissions

#### GET /profiles
- **Purpose**: List profiles with filters
- **Permission Required**: `profiles:read`
- **Query Parameters**:
  - `profile_type`: "bride" or "groom"
  - `community`: Filter by community
  - `district`: Filter by district
  - `place`: Filter by place
  - `status`: pending_approval, approved, rejected
  - `search`: Search by name, code, or place
- **Response**: Array of `ProfileListItem`
- **Pagination**: Client-side (all results returned, frontend paginates)
- **Scope**: Auto-filtered by user's scope (if scoped admin)

#### GET /profiles/stats
- **Purpose**: Get profile statistics
- **Permission Required**: `profiles:read`
- **Response**: 
  ```json
  {
    "total": 150,
    "pending_approval": 25,
    "approved": 120,
    "rejected": 5
  }
  ```

#### GET /profiles/{profile_id}
- **Purpose**: Get complete profile details
- **Permission Required**: `profiles:read`
- **Response**: `ProfileResponse` (all fields)
- **Status Code**: 200 (success), 404 (not found), 403 (out of scope)

#### PATCH /profiles/{profile_id}
- **Purpose**: Update profile
- **Permission Required**: `profiles:manage`
- **Request Body**: `ProfileUpdateRequest` (only changed fields)
- **Response**: Updated `ProfileResponse`
- **Status Code**: 200 (success), 404 (not found), 403 (out of scope), 400 (invalid)

#### DELETE /profiles/{profile_id}
- **Purpose**: Delete profile
- **Permission Required**: `profiles:manage`
- **Response**: Empty body
- **Status Code**: 204 (No Content - success), 404 (not found), 403 (out of scope)

---

## Frontend Component Hierarchy

### Page Structure

```
/admin/brides
├── BrideManagementPage (apps/web/app/admin/brides/page.tsx)
│   ├── Breadcrumb Navigation
│   ├── Page Title: "Bride Management"
│   └── ProfileManagementView (components/admin/profiles/ProfileManagementView.tsx)
│       ├── Profile List Controls
│       │   ├── Search Box
│       │   ├── Filter Button
│       │   └── Export Buttons (CSV, Excel)
│       ├── ProfileFilterBar (components/admin/profiles/ProfileFilterBar.tsx)
│       │   ├── Community Filter
│       │   ├── Religion Filter
│       │   ├── State Filter
│       │   ├── Education Filter
│       │   └── Occupation Filter
│       ├── Profile List Table
│       │   ├── Checkbox Column (for bulk actions)
│       │   ├── Profile ID Column
│       │   ├── Name Column
│       │   ├── Phone Column
│       │   ├── Email Column
│       │   ├── Status Column (with StatusBadge)
│       │   ├── Community Column
│       │   └── Actions Column
│       │       ├── View Button → /admin/brides/{id}
│       │       ├── Edit Button → /admin/brides/{id}/edit
│       │       └── Delete Button
│       └── Pagination Component
│           ├── Previous Button
│           ├── Page Numbers
│           └── Next Button

/admin/brides/{id}
├── BrideProfilePage (apps/web/app/admin/brides/[id]/page.tsx)
│   └── ProfileDetailView (components/admin/profiles/ProfileDetailView.tsx)
│       ├── Profile Header
│       │   ├── Profile Picture
│       │   ├── Name
│       │   ├── Status Badge
│       │   └── Action Buttons (Edit, Delete, Back)
│       ├── Profile Sections (organized by category)
│       │   ├── Personal Information Section
│       │   ├── Religious Information Section
│       │   ├── Contact Information Section
│       │   ├── Education Section
│       │   ├── Career Section
│       │   ├── Family Section
│       │   └── Partner Preferences Section
│       └── Metadata
│           ├── Profile Code
│           ├── Created Date
│           ├── Last Updated Date
│           └── Created By (admin name)

/admin/brides/new
├── NewBrideProfilePage (apps/web/app/admin/brides/new/page.tsx)
│   └── ProfileWizard (components/admin/profiles/ProfileWizard.tsx)
│       ├── Step 1: Basic Information
│       ├── Step 2: Religious Details
│       ├── Step 3: Contact Information
│       ├── Step 4: Education
│       ├── Step 5: Career
│       ├── Step 6: Family Details
│       ├── Step 7: Partner Preferences
│       ├── Step 8: Login Credentials
│       ├── Step 9: Location Scope (optional)
│       └── Navigation (Back, Next, Submit)

/admin/brides/{id}/edit
├── EditBrideProfilePage (apps/web/app/admin/brides/[id]/edit/page.tsx)
│   └── ProfileEditForm (components/admin/profiles/ProfileEditForm.tsx)
│       ├── All profile fields (pre-populated)
│       ├── Status selector (dropdown)
│       └── Save/Cancel buttons
```

### State Management

**Zustand Store** (`apps/web/lib/stores/auth-store.ts`):
- `accessToken`: JWT access token
- `refreshToken`: JWT refresh token
- `user`: Current admin user info
- `isAuthenticated`: Boolean flag
- `setAccessToken()`: Update access token
- `clearSession()`: Logout

**Component State** (React hooks):
- `profiles`: Array of loaded profiles
- `loading`: Boolean for loading state
- `loadError`: Error message if load fails
- `search`: Search query string
- `filters`: Active filter object
- `page`: Current pagination page
- `selected`: Set of selected profile IDs (for bulk actions)

### API Client

**Location**: `apps/web/lib/api/client.ts`

**Features**:
- Axios-based HTTP client with interceptors
- Automatic JWT token injection in Authorization header
- Automatic token refresh on 401 responses
- Request/response logging in development
- Error extraction and formatting

**Profile API Functions** (`apps/web/lib/api/profiles.ts`):
- `listProfiles(params)`: GET /profiles
- `getProfile(id)`: GET /profiles/{id}
- `createProfile(payload)`: POST /profiles
- `updateProfile(id, payload)`: PATCH /profiles/{id}
- `deleteProfile(id)`: DELETE /profiles/{id}

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          BRIDE MANAGEMENT FLOW                               │
└─────────────────────────────────────────────────────────────────────────────┘

STEP 1: LOGIN FLOW
─────────────────────────────────────────────────────────────────────────────
  Admin Browser                 Next.js Frontend                 FastAPI Backend
       │                               │                               │
       │──→ Open login page────────────→│                               │
       │                               │──→ POST /auth/login───────────→│
       │                               │   (email, password)            │
       │                               │                        ┌──────┐│
       │                               │                        │ Verify
       │                               │                        │ User &
       │                               │                        │ Hash
       │                               │                        └──────┘│
       │                               │←──── 200 OK ──────────────────│
       │                               │   (access_token,               │
       │←────────────────────────────────   refresh_token, user)       │
       │   Store tokens in state
       │

STEP 2: NAVIGATE TO BRIDE MANAGEMENT
─────────────────────────────────────────────────────────────────────────────
  Admin Browser                 Next.js Frontend                 FastAPI Backend
       │                               │                               │
       │──→ Click Bride Management────→│                               │
       │    (/admin/brides)            │──→ GET /profiles──────────────→│
       │                               │   (Bearer: access_token)       │
       │                               │                        ┌──────┐│
       │                               │                        │ Verify
       │                               │                        │ JWT &
       │                               │                        │ Scope
       │                               │                        │
       │                               │   Query PostgreSQL:     │
       │                               │   SELECT * FROM         │
       │                               │   profiles WHERE        │
       │                               │   profile_type='bride'  │
       │                               │                        └──────┘│
       │                               │←──── List of Profiles ────────│
       │←────────────────────────────────   (JSON array)               │
       │   Render table with profiles


STEP 3: VIEW PROFILE DETAILS
─────────────────────────────────────────────────────────────────────────────
  Admin Browser                 Next.js Frontend                 FastAPI Backend
       │                               │                               │
       │──→ Click View Profile────────→│                               │
       │    (/admin/brides/{id})       │──→ GET /profiles/{id}────────→│
       │                               │                               │
       │                               │                        ┌──────┐│
       │                               │                        │ Verify
       │                               │                        │ Scope
       │                               │   SELECT * FROM        │
       │                               │   profiles WHERE       │
       │                               │   id=?                 │
       │                               │                        └──────┘│
       │                               │←──── Full Profile ────────────│
       │←────────────────────────────────   (JSON object)              │
       │   Display profile details


STEP 4: EDIT PROFILE
─────────────────────────────────────────────────────────────────────────────
  Admin Browser                 Next.js Frontend                 FastAPI Backend
       │                               │                               │
       │──→ Fill edit form──────────────→│                               │
       │                               │                               │
       │──→ Click Save─────────────────→│──→ PATCH /profiles/{id}──────→│
       │                               │   (changed fields)             │
       │                               │                        ┌──────┐│
       │                               │                        │ Verify
       │                               │                        │ Scope &
       │                               │                        │ Perms
       │                               │   UPDATE profiles      │
       │                               │   SET field1=?,        │
       │                               │       field2=?,        │
       │                               │       updated_at=NOW() │
       │                               │   WHERE id=?           │
       │                               │                        └──────┘│
       │                               │←──── Updated Profile ─────────│
       │←────────────────────────────────   (200 OK)                   │
       │   Show success toast
       │

STEP 5: CREATE NEW PROFILE
─────────────────────────────────────────────────────────────────────────────
  Admin Browser                 Next.js Frontend                 FastAPI Backend
       │                               │                               │
       │──→ Fill wizard form────────────→│                               │
       │   (all profile fields +        │                               │
       │    login credentials)          │                               │
       │                               │                               │
       │──→ Click Create Profile───────→│──→ POST /profiles ───────────→│
       │                               │                               │
       │                               │                        ┌──────┐│
       │                               │                        │Validate
       │                               │                        │ input
       │                               │                        │
       │                               │  1. Create User account│
       │                               │     INSERT INTO users  │
       │                               │     (email, phone, pwd)│
       │                               │                        │
       │                               │  2. Assign role        │
       │                               │     INSERT INTO        │
       │                               │     user_roles         │
       │                               │                        │
       │                               │  3. Generate code      │
       │                               │     profile_code =     │
       │                               │     CMB+timestamp      │
       │                               │                        │
       │                               │  4. Create Profile     │
       │                               │     INSERT INTO        │
       │                               │     profiles (all data)│
       │                               │                        └──────┘│
       │                               │←──── New Profile ─────────────│
       │←────────────────────────────────   (201 Created)              │
       │   Redirect to profile detail
       │

STEP 6: DELETE PROFILE
─────────────────────────────────────────────────────────────────────────────
  Admin Browser                 Next.js Frontend                 FastAPI Backend
       │                               │                               │
       │──→ Click Delete──────────────→│                               │
       │    (confirm dialog)            │──→ DELETE /profiles/{id}──────→│
       │                               │                               │
       │                               │                        ┌──────┐│
       │                               │                        │ Verify
       │                               │                        │ Scope &
       │                               │                        │ Perms
       │                               │   DELETE FROM profiles │
       │                               │   WHERE id=?           │
       │                               │                        └──────┘│
       │                               │←──── 204 No Content ──────────│
       │←────────────────────────────────                              │
       │   Remove from list
       │

DATABASE SCHEMA (PostgreSQL)
─────────────────────────────────────────────────────────────────────────────

   users table                       profiles table
   ──────────                        ───────────────
   id (UUID) ───┐                  id (UUID)
   email        │                  profile_code
   phone        │                  profile_type (bride/groom)
   hashed_pwd   │                  status (pending/approved/rejected)
   ...          │                  created_by ──→ users.id
                └─→ user_roles     updated_by ──→ users.id
                   ─────────────   user_id ──────→ users.id
                   user_id ────┐   community
                   role_id     │   district
                               │   place
                               └─→ [50+ profile fields]
                                   created_at
                                   updated_at

```

---

## Key Business Rules & Constraints

### Authentication & Authorization
- **All endpoints require valid JWT access token** in Authorization header
- **All profile operations require appropriate permission**:
  - `profiles:read` for GET endpoints
  - `profiles:manage` for POST/PATCH/DELETE endpoints
- **Token refresh**: Access token lasts 15 minutes, refresh token lasts 7 days
- **Session persistence**: Refresh token stored in localStorage

### Scope-Based Access Control
- **Unscoped admin** (super_admin, no community set):
  - Can see and manage ALL profiles
  - Can create profiles for any community/district
- **Scoped admin** (community_admin with community/district set):
  - Can ONLY see profiles in their assigned community AND district
  - Automatically prevented from creating out-of-scope profiles
  - Cannot edit scope of existing profiles
- **Object-level checks**: Every profile access validates `profile.community == current_user.community`

### Data Validation
- **Email**: Required, must be unique across system, valid email format
- **Phone**: Must be unique if provided
- **Password**: Minimum 8 characters, hashed using bcrypt
- **Profile type**: Must be "bride" or "groom", cannot be changed
- **Status**: Only valid values are pending_approval, approved, rejected
- **All form fields**: Validated for type and length constraints

### Profile Lifecycle
1. Created as "pending_approval" status by admin
2. Admin reviews and changes status to "approved" or "rejected"
3. Only "approved" profiles are visible to regular users
4. Profile owner (bride/groom) can login with their email/password
5. Profile owner can view/edit their own profile

### Related Entities
- **User table**: Stores profile owner's login credentials (created automatically)
- **User roles table**: Links user to "user" role (created automatically)
- **Audit logs** (optional): Tracks who created/updated/deleted profiles

---

## Summary

**Bride Management** is a complete system for:
1. **Admin authentication** via secure JWT tokens
2. **Listing profiles** with scope-based filtering and search
3. **Viewing details** of individual profiles
4. **Creating new profiles** with comprehensive form data
5. **Editing profiles** including approval status
6. **Deleting profiles** when needed

The system ensures **data security** through:
- JWT authentication
- Role-based permissions
- Scope-based access control
- Unique constraints on email and phone
- Secure password hashing

All data is **persisted in PostgreSQL** with proper relationships and timestamps for audit trail.
```

## How to Use This Content

You can now create a new markdown file in your workspace and paste this content. I recommend:

1. **File location**: `BrideManagement.md` (replace the existing incomplete file)
2. **Or create a new file**: `d:\Workspace\CommunityMatrimony\docs\Bride_Management_Process.md`

Since I cannot create files directly (Ask mode limitation), you'll need to create the file and paste this content. The document provides a comprehensive, step-by-step explanation of the entire bride management flow from login through database operations.

