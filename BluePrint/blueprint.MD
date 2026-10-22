# MERCHANT OF INDIA
## Complete Product, Technical & Multi-Agent Development Blueprint

**Version:** 2.0  
**Specification date:** 22 October 2026  
**Project:** MerchantIndia  
**Public website:** https://merchantofindia.com/  
**Primary brand:** Merchant of India  
**Secondary brand:** Business India  
**Target market:** India  
**Project approach:** AI-first development, low initial cost, production-grade architecture

---

# SECTION A — INSTRUCTIONS TO THE RECEIVING AI

## A1. Your Mission

You are the lead engineering AI responsible for designing, implementing, integrating, testing, and documenting a fully functional B2B + B2C marketplace called **Merchant of India**.

You may use specialized AI sub-agents for architecture, frontend, backend, database, security, testing, migration, and deployment.

Your job is not to create only a visual concept, landing page, or mockup. The final deliverable must be a working, integrated, secure marketplace application implementing the requirements in this document.

The current public website runs at https://merchantofindia.com/. Preserve it during development. Build the replacement in a separate environment. Do not modify the live WordPress installation, DNS, or production data without explicit authorization.

Treat this specification as the authoritative statement of requested product behavior. If an existing implementation conflicts with it, report the conflict and recommend an appropriate migration or correction.

Inspect any existing repository, design document, code, or database configuration before creating replacements. Do not assume that the existence of a UI prototype means the backend has been developed.

Use clean, maintainable, understandable code. The project owner has basic WordPress and hosting knowledge but limited programming experience.

The platform should be manageable by one administrator at launch, with support for adding staff later.

## A2. Non-Negotiable Product Rules

1. Merchant of India connects buyers and sellers; it does not sell products itself.
2. Do not implement a conventional buyer–seller shopping cart or product checkout.
3. Buyers and sellers negotiate and arrange payments and fulfilment independently.
4. Merchant of India may charge for its own subscriptions, promotions, advertisements, and lead-access services.
5. All eligible visitors can browse public product, service, and business information.
6. Seller phone numbers, WhatsApp contact details, and private email addresses require verified registration and server-side authorization before disclosure.
7. An individual uses one account for buying and selling, activating seller functionality when needed.
8. Products and professional services have distinct data structures and listing forms.
9. The marketplace operates across all Indian states and union territories.
10. The launch interface supports English, Hindi, and Telugu.
11. Seller verification and premium subscription status remain independent.
12. New sellers undergo initial listing moderation; established sellers may gain automatic publishing privileges.
13. A complete marketplace is the public launch objective, although internal development must be incremental.
14. The design uses the orange, white, and green palette with configurable Merchant of India / Business India branding.
15. Develop the mobile-responsive website and PWA first; a separate Android application comes later.
16. Include a dedicated, administrator-operated migration system for existing WordPress data.
17. Revenue features must be independently configurable from the admin dashboard.
18. Do not fabricate verified ratings, seller numbers, sales, platform statistics, or testimonials.
19. Never store credentials, API keys, or secrets in source control.
20. Do not claim a feature is completed until it has functional tests and is integrated into the application.

---

# SECTION B — BUSINESS AND PRODUCT MODEL

## B1. Platform Description

Merchant of India is a nationwide digital commerce discovery and business networking platform.

It serves three broad groups:

**Business suppliers:** Manufacturers, wholesalers, distributors, retailers, and other permitted product businesses.

**Professional service providers:** Electricians, plumbers, technicians, repair businesses, logistics services, designers, consultants, and other approved professionals.

**Buyers:** Individual consumers, retailers, manufacturers, procurement teams, small businesses, and other organizations sourcing goods or services.

The platform provides discovery, communication, RFQs, quotations, trust indicators, and business lead management.

Merchant of India does not participate in the commercial contract or collect product purchase payments on behalf of sellers.

## B2. Key User Personas

**Guest Visitor**
- Searches the public marketplace.
- Browses product and service categories.
- Views seller names, locations, public descriptions, ratings, and verification statuses.
- Cannot retrieve private seller contacts, send enquiries, chat, or submit requirements without registration.

**Registered Buyer**
- Verifies a mobile number using OTP.
- Reveals eligible seller contact information.
- Sends enquiries.
- Posts public or private purchasing requirements.
- Receives and compares quotations.
- Exchanges messages with sellers.
- Saves products and businesses.
- Leaves eligible interaction-based reviews.
- Reports suspicious content.

**Registered Seller**
- Begins as a buyer and activates a seller profile.
- Creates a business profile.
- Publishes products or services, subject to publishing permissions.
- Responds to enquiries and RFQs.
- Prepares quotations.
- Manages leads and conversations.
- Applies for business verification.
- Views performance analytics.
- Optionally purchases premium features.

**Administrator**
- Manages users, sellers, verification, categories, listings, payments for platform services, and complaints.
- Controls revenue models and site settings.
- Monitors errors, migration jobs, and marketplace activity.
- Manages branding and language settings.

**Future Staff Members**
- Moderators, verification officers, support operators, marketing staff, and financial administrators.
- Access is restricted by role and explicit permissions.

## B3. Supported Marketplace Scope

Included:
- B2B product discovery.
- B2C product discovery.
- Wholesale and bulk sourcing.
- Retail product enquiries.
- Professional service discovery.
- Local and national supplier search.
- Buying requirement posting.
- Quotations and negotiation.
- Paid seller promotion and marketplace advertising.

Not automatically included:
- Merchant-operated inventory.
- Buyer–seller payment escrow.
- Platform-operated shipping.
- Warehousing.
- Product delivery management.
- Order fulfilment.
- Consumer shopping cart and conventional purchase checkout.
- Franchise, real estate, regulated products, or other special verticals unless separately approved through category management.

---

# SECTION C — DESIGN SYSTEM & UX

## C1. Visual Direction

Create a modern, professional marketplace that combines:

- IndiaMART-style supplier discovery.
- Amazon-style product browsing, imagery, and filters.
- Clean contemporary SaaS-style dashboards.
- Simple mobile navigation.
- Strong trust and verification indicators.

Do not copy the visual assets, proprietary layouts, or trademarks of these reference companies.

Avoid dated directory designs, excessive banners, crowded navigation, and decorative clutter.

## C2. Colour Tokens

| Token | Value | Application |
|---|---|---|
| Saffron Orange | #FF9933 | Brand accent, primary CTAs |
| India Green | #138808 | Secondary accents, verified/success indicators |
| White | #FFFFFF | Principal backgrounds |
| Deep Navy | #0F172A | Navigation, headings, dark surfaces |
| Charcoal | #1F2937 | Main text |
| Slate Gray | #6B7280 | Secondary text |
| Light Surface | #F8FAFC | Alternate sections |
| Border Gray | #E5E7EB | Borders and dividers |
| Error | #DC2626 | Validation and destructive actions |
| Warning | #D97706 | Pending reviews and warnings |
| Information | #2563EB | Links and information states |

Use appropriate contrast-checked variants for text and interactive controls. The bright saffron accent must not be used as small text against a white background.

The admin interface must permit future adjustment of brand colours, logos, names, taglines, favicons, and PWA icons.

Optionally support light and dark themes using the same semantic design tokens. The default visual identity should remain light and tricolour-inspired.

## C3. Typography and Layout

Use a readable contemporary sans-serif font family with appropriate Devanagari and Telugu fallbacks.

Recommended sizes:
- Hero: 40px desktop, 28px mobile.
- Primary heading: 32px desktop, 24px mobile.
- Section heading: 24px desktop, 20px mobile.
- Card heading: 18px desktop, 16px mobile.
- Body: approximately 16px.
- Metadata: 12–14px.

Layout:
- Mobile-first starting near 375px width.
- Maximum principal content width: 1280px.
- Base spacing scale: 4px.
- Mobile gutters: 16px.
- Desktop gutters: approximately 24px.
- Card corner radius: 12–16px.
- Dashboard sidebar: approximately 260px with a collapsible version.
- Responsive grids and content-aware card layouts.

Meet WCAG 2.2 AA accessibility requirements as the design target.

Do not depend on colour alone to communicate errors, verification, or important statuses.

## C4. Shared UI Component Library

Implement reusable:
- Buttons and links.
- Navigation bars.
- Mobile drawers.
- Responsive bottom navigation.
- Search fields and autocomplete.
- Location and category selectors.
- Listing cards.
- Business cards.
- RFQ cards.
- Quotation cards.
- Verification badges.
- Sponsored labels.
- Form controls.
- OTP inputs.
- Multi-step forms.
- Data tables.
- Filters and sorting.
- Dialogs and bottom sheets.
- Notifications and toasts.
- File upload controls.
- Skeleton loaders.
- Empty states.
- Pagination.
- Breadcrumbs.
- Charts.
- Language switchers.
- Permission-aware contact reveal controls.

The component library must be accessible, responsive, and reusable across public, buyer, seller, and admin sections.

---

# SECTION D — WEBSITE INFORMATION ARCHITECTURE

## D1. Public Website

Required pages:

1. Homepage
2. Product directory
3. Product category pages
4. Product detail page
5. Services directory
6. Service category pages
7. Service detail page
8. Supplier/business directory
9. Supplier/business profile page
10. Unified search results
11. Public buying requirements directory
12. RFQ public detail
13. Location-based marketplace pages
14. Seller registration information
15. Membership and advertising information
16. How it works
17. About Merchant of India
18. Business India information
19. Contact and support
20. Help center and FAQs
21. Privacy policy
22. Terms of service
23. Marketplace listing policy
24. Complaints and grievance information
25. Authentication and OTP pages

Illustrative URL conventions:
- `/en`
- `/en/products`
- `/en/products/[slug]`
- `/en/services`
- `/en/services/[slug]`
- `/en/suppliers`
- `/en/business/[slug]`
- `/en/search`
- `/en/categories/[slug]`
- `/en/locations/[state]/[city]`
- `/en/requirements`
- `/en/requirements/[id]`
- `/en/how-it-works`

Use the equivalent `/hi` and `/te` language prefixes.

Use stable internal identifiers even if public slugs change.

## D2. Homepage Structure

In order:

1. Brand header displaying Merchant of India and Business India.
2. Language selector, login/register, notifications where relevant.
3. Main navigation: Products, Services, Suppliers, Post Requirement, Become a Seller.
4. Prominent search bar and location selector.
5. Hero statement describing product, service, and supplier discovery across India.
6. Primary discovery and RFQ CTAs.
7. Popular categories.
8. Featured product listings.
9. Featured professional services.
10. Verified businesses.
11. Buying requirement introduction.
12. Seller onboarding promotion.
13. How the platform works.
14. Help, company, policy, and language links in footer.

Use actual marketplace records, not fabricated proof-of-success statistics.

If insufficient live listings exist, display honest empty states, curated approved content, or clearly labelled demonstration content in nonproduction environments.

## D3. Product Detail Page

Display:
- Title.
- Image gallery.
- Category.
- Description.
- Specifications.
- Product variants where applicable.
- Fixed, starting, range, or on-request pricing.
- MOQ.
- Quantity-based price tiers.
- Availability and delivery coverage information.
- Business name and location.
- Verification status.
- Seller rating and response indicators when available.
- Send Enquiry.
- Request Quotation.
- View Phone Number.
- Contact on WhatsApp.
- Save Listing.
- Related products.

No Add to Cart or Buy Now button for product transactions.

## D4. Service Detail Page

Display:
- Service name.
- Category.
- Description.
- Coverage locations.
- Provider identity.
- Service images.
- Qualifications or certifications where verified.
- Pricing model: fixed, starting, hourly, daily, project-based, or quotation-only.
- Availability information.
- Enquiry/contact options.
- Reviews and trust indicators.
- Related providers.

## D5. Business Profile

Display:
- Business name and logo.
- Cover image.
- Seller type.
- Description.
- Business location and service areas.
- Verification status.
- Public certifications.
- Account age.
- Rating and review count.
- Response rate and typical response time where statistically meaningful.
- Product and service listings.
- Contact reveal.
- Enquiry button.
- Save/follow control.

Tab structure:
Overview, Products, Services, Reviews, Certifications.

Do not publish private verification documents or sensitive registration identifiers without a valid purpose and authorization.

---

# SECTION E — ACCOUNTS, AUTHENTICATION & PERMISSIONS

## E1. Registration Model

One identity per user, with multiple marketplace capabilities.

New accounts default to buyer status.

Buyer onboarding:
1. Enter Indian mobile number.
2. Request OTP.
3. Verify OTP.
4. Accept applicable terms and privacy notice.
5. Set preferred language.
6. Complete optional personal profile.
7. Access buyer dashboard.

Use a real supported authentication service in production.

Use local testing adapters or test credentials only in nonproduction environments.

Never pretend OTP verification has occurred when no verification service exists.

## E2. Seller Activation

From buyer dashboard:
1. Select Become a Seller.
2. Choose manufacturer, wholesaler, distributor, retailer, or service provider.
3. Enter business identity.
4. Choose product/service categories.
5. Provide business location and service areas.
6. Provide seller contact details.
7. Complete profile.
8. Submit initial listings for moderation.
9. Optionally request verification.

Onboarding should save drafts and support resuming later.

## E3. Seller Trust Levels

**Registered Seller:** Mobile-verified account, basic business profile, moderated initial listings.

**Verified Seller:** Additional documentation, administrator review, approved verification badge.

**Premium Seller:** Paid platform benefits; verification remains independent.

Premium status cannot automatically award a verified badge or manipulate organic review scores.

## E4. Core Permissions

Guest:
- Read public approved listings and profiles.
- Cannot access private contact data or marketplace communication.

Registered Buyer:
- Reveal seller contact information through authorized endpoints.
- Create enquiries and RFQs.
- View own quotations and communications.
- Review sellers following eligible interactions.

Seller:
- Manage listings belonging to an authorized business.
- View leads and enquiries directed to that business.
- Reply to RFQs under the relevant business identity.
- Manage business subscriptions and promotions.

Moderator:
- Review assigned listings and reports.
- Cannot automatically access financial administration or all private user data.

Verification Officer:
- View verification requests and necessary documents.
- Approve or reject verification based on documented policy.

Finance Admin:
- View appropriate marketplace-service billing records.
- No unrestricted access to sensitive messages or verification documents.

Super Admin:
- Manage platform configuration and administrator roles.
- Sensitive actions require stronger authentication and logging.

Enforce all permissions at the server/database boundary, not just in the interface.

---

# SECTION F — MARKETPLACE FUNCTIONAL REQUIREMENTS

## F1. Product and Service Listings

Listing types: `product` and `service`.

Shared fields:
- Owner business.
- Title and description.
- Category.
- Subcategory.
- Images.
- Location.
- Status.
- Language.
- Publication timestamp.
- Last updated timestamp.
- Moderation history.

Product-specific:
- Brand where relevant.
- Product specifications.
- Variants.
- Unit of measure.
- MOQ.
- Availability.
- Delivery coverage.
- Bulk pricing tiers.

Service-specific:
- Service areas.
- Pricing type.
- Starting/fixed/hourly/daily/project rate.
- Service specifications.
- Relevant availability.
- Qualifications or credentials where appropriate.

Pricing types:
- Fixed.
- Price range.
- Starting from.
- Negotiable.
- Price on request.
- Quantity-tiered wholesale rates.
- Service-specific rate structure.

Represent currency using ISO currency codes and numeric decimal-safe values, not floating-point-only price storage.

## F2. Listing Lifecycle

Recommended states:
- Draft.
- Submitted.
- Pending Review.
- Published.
- Rejected.
- Paused.
- Archived.
- Removed.

New sellers' initial listings require review.

Established sellers may gain auto-publication based on explicit administrator policy and recorded history.

Suspicious content, restricted categories, and significant edits may require review regardless of seller tier.

Record moderation reasons and responsible reviewers.

## F3. Search System

Search across products, services, categories, and businesses.

Required features:
- Autocomplete.
- Spelling tolerance.
- Synonym matching.
- English, Hindi, and Telugu category/keyword discovery.
- Manufacturer/wholesaler/retailer/service provider filters.
- State, district, city, and PIN-code filtering.
- Price filtering.
- MOQ filtering.
- Verification filtering.
- Sorting by relevance, recency, price when applicable.
- Relevant nearby businesses.
- Map-based discovery where location data is available.

Initial implementation:
- PostgreSQL full-text search and appropriate indexes.
- Category and location lookup tables.
- Curated synonym and multilingual mappings.

Upgrade to a dedicated search engine only when measurable requirements justify it.

Public organic rankings should prioritize relevance, location compatibility, quality, and response indicators.

Paid placements must be clearly labelled Sponsored.

## F4. Contact Reveal and Lead Tracking

Contact reveal is a key product requirement.

Flow:
1. Visitor opens a listing.
2. Public seller identity is displayed.
3. Visitor clicks View Phone Number or WhatsApp.
4. If unauthenticated, require login/OTP.
5. Server verifies account and applicable access rules.
6. Server records the reveal or click event.
7. Server returns the permitted contact detail.
8. Frontend displays the information.
9. Seller analytics update using appropriate aggregation.

Private contact data must never be embedded in the initial public HTML, page props, search indexes, anonymous API responses, or shared caches.

Track separate event types:
- Listing impression.
- Listing detail view.
- Contact reveal.
- WhatsApp click.
- Enquiry submitted.
- RFQ response.
- Quotation sent.
- Reply received.

A contact reveal or WhatsApp click is not proof of a completed call, sale, or business transaction.

Prevent excessive harvesting using rate limits, anomaly detection, and documented abuse controls.

## F5. Enquiries

Registered buyers can create enquiries associated with a listing or business.

Fields:
- Buyer.
- Seller business.
- Related listing.
- Subject.
- Message.
- Quantity and unit when relevant.
- Optional attachment.
- Status.
- Created/updated timestamps.

Statuses:
- New.
- Viewed.
- Replied.
- In Negotiation.
- Closed.
- Reported/Restricted.

Seller dashboards show enquiries and response deadlines.

The buyer can track and continue the enquiry through messaging.

## F6. Public and Private RFQs

RFQ means Request for Quotation.

Buyers can:
- Post public requirements.
- Send private RFQs to chosen suppliers.
- Specify product/service, quantity, unit, target budget, delivery location, and needed-by date.
- Upload supporting details.
- Edit or withdraw requirements according to lifecycle rules.
- Review received quotations.

Public RFQs are discoverable to eligible sellers.

Private RFQs are visible only to the buyer, invitees, and authorized platform administrators.

RFQ states:
- Draft.
- Submitted.
- Pending Moderation.
- Open.
- Matched.
- Quoting.
- Closed.
- Expired.
- Cancelled.
- Removed.

Personal buyer contact information is not automatically made public in RFQs.

## F7. Seller Matching

Build deterministic matching first.

Primary factors:
- Category.
- Keywords and product/service capabilities.
- Seller type.
- Buyer location.
- Seller service areas.
- MOQ compatibility.
- Seller availability.
- Verification and responsiveness as appropriate.

Matching pipeline:
1. Validate RFQ.
2. Moderate or automatically screen.
3. Retrieve relevant seller candidates.
4. Score suitability.
5. Exclude blocked or ineligible sellers.
6. Rank candidate businesses.
7. Notify eligible matches.
8. Record delivery and response events.

Store matching reasons for administrator troubleshooting.

Do not require paid AI APIs for basic matching.

## F8. Quotations

Sellers can submit quotations containing:
- RFQ reference.
- Supplier identity.
- Quotation number.
- Itemized details.
- Quantities and units.
- Price per unit and total.
- Currency.
- Tax treatment if stated.
- Availability.
- Delivery estimate.
- Payment terms.
- Validity date.
- Notes.
- Attachments.
- Revision number.

Quotation states:
- Draft.
- Submitted.
- Viewed.
- Revised.
- Withdrawn.
- Expired.
- Accepted by Buyer.
- Declined.
- Closed.

Acceptance records buyer preference or agreement intent; it must not automatically trigger a product transaction or platform payment.

Preserve quotation revisions as immutable historical records.

## F9. Quotation Comparison

Allow buyers to compare supplier offers by:
- Unit price.
- Total price.
- MOQ.
- Delivery timing.
- Availability.
- Quotation validity.
- Seller verification.
- Rating.
- Response indicators.
- Quotation conditions.

Desktop: comparison table.

Mobile: swipeable quotation cards, with optional comparison between two offers.

The platform should not falsely certify the commercial quality of a quotation.

## F10. Messaging

Internal messaging between authorized buyers and sellers.

Features:
- Conversation list.
- Context-linked threads.
- Text messages.
- Attachments.
- Delivery/read indicators where appropriate.
- Realtime updates.
- Notifications.
- Report/block controls.
- Basic spam prevention.
- Message history.

Conversation contexts may include a listing, enquiry, RFQ, or quotation.

Only authorized participants and narrowly authorized staff may access conversation contents.

Prevent unauthorized users from guessing conversation IDs and retrieving messages.

## F11. Reviews and Reputation

Allow interaction-based seller reviews.

Eligibility:
- Registered buyer.
- Recorded qualifying buyer–seller interaction.
- No duplicate review outside permitted update rules.
- Applicable anti-abuse checks.

Display reviews as based on platform interactions, not as verified purchases.

Ratings:
- 1–5 stars.
- Written feedback.
- Seller response.
- Report and appeal options.

Seller reputation indicators:
- Verification level.
- Account age.
- Profile completeness.
- Response rate.
- Typical response time.
- Review rating and count.

Do not award superior reputation solely through payment.

## F12. Trust, Safety, and Complaints

Support reporting:
- Accounts.
- Listings.
- Messages.
- Reviews.
- Fraudulent or misleading behavior.
- Other policy violations.

Complaint records:
- Case number.
- Reporter.
- Subject account/listing/message.
- Category.
- Description.
- Evidence.
- Status.
- Assigned staff.
- Actions.
- Appeal history.

Statuses:
- Submitted.
- Under Review.
- Awaiting Information.
- Resolved.
- Rejected.
- Appealed.
- Closed.

Admin actions:
- Warning.
- Listing removal.
- Listing restriction.
- Account restriction.
- Suspension.
- Restoration.
- Appeal review.

Automated systems may flag suspicious activity, but sensitive enforcement decisions need human-review mechanisms.

---

# SECTION G — DASHBOARD REQUIREMENTS

## G1. Buyer Dashboard

Required modules:
- Overview and recent activity.
- Personal profile.
- Enquiries.
- My Requirements.
- RFQ creation and management.
- Received quotations.
- Quotation comparison.
- Messages.
- Saved products and services.
- Saved businesses.
- My reviews.
- Complaints and reports.
- Notifications.
- Language and privacy settings.
- Become a Seller.

The homepage should prioritize active RFQs, new quotations, messages, and pending actions.

## G2. Seller Dashboard

Required modules:
- Overview.
- Business profile management.
- Products.
- Services.
- Listing moderation status.
- Leads and contact analytics.
- Received enquiries.
- RFQ opportunities.
- Submitted quotations.
- Messages.
- Reviews and ratings.
- Seller verification.
- Seller reputation insights.
- Premium membership.
- Sponsored listings.
- Lead credits.
- Advertising.
- Complaints and appeals.
- Notification preferences.
- Account settings.

Seller dashboard should prominently display:
- Enquiries requiring a reply.
- RFQs nearing deadlines.
- Rejected listings needing corrections.
- Verification issues.
- Subscription or credit status.

## G3. Administrator Dashboard

Top-level sections:

**Marketplace Operations**
- Users.
- Businesses.
- Seller verification.
- Listings.
- Categories.
- Locations.
- Moderation.
- Reviews.
- Complaints.

**Business Operations**
- Enquiries.
- RFQs.
- Quotations.
- Lead credits.
- Subscriptions.
- Promotions.
- Advertising.
- Platform-service payments.

**Platform Configuration**
- Branding.
- Languages.
- Feature flags.
- SEO.
- Notification templates.
- Category-specific rules.
- User permissions.

**Technical Operations**
- Error monitoring.
- Background jobs.
- Integration status.
- Migration manager.
- Audit logs.
- Backup status.
- System health.

The administrator home screen should show urgent exceptions before vanity statistics.

---

# SECTION H — MONETIZATION ARCHITECTURE

## H1. Revenue Features

Implement support for:
- Free seller membership.
- Premium subscriptions.
- Featured businesses.
- Sponsored listings.
- Sponsored category placement.
- Paid advertising.
- Monthly free lead allowances.
- Pay-per-lead options.
- Promotional lead credits.
- Discounts/coupons for platform services.

All monetization channels must be individually configurable.

Initial default recommendation:
- Free seller accounts: enabled.
- Buyer enquiries: free.
- Premium plans: configured but disabled until approved.
- Sponsored listings: disabled until approved.
- Paid lead access: disabled until approved.
- Free RFQ responses: generously allowed or unlimited initially.

These are deployment defaults, not immutable business rules.

## H2. Subscription Controls

Admin can:
- Define plans.
- Set billing periods.
- Configure benefits.
- Configure quotas.
- Activate/suspend plans.
- Manage trials/promotions.
- View payment and renewal records.

Entitlements must be checked on the server.

A cancelled plan must not silently erase existing business content.

## H3. Lead Credits

Maintain a credit ledger with:
- Credit grant.
- Free allowance.
- Purchased credit.
- Credit spend.
- Reversal.
- Expiration, where applicable.

Ensure idempotent credit transactions.

Do not charge twice for retries.

Do not sell access to private buyer details without valid permissions and applicable consent.

## H4. Payments

Payment processing covers Merchant of India's own services only.

Payment lifecycle:
1. User selects service.
2. Server validates offer.
3. Server creates payment order/subscription request.
4. Gateway collects payment.
5. Verified webhook reports payment status.
6. Server records payment idempotently.
7. Entitlement is activated or updated.
8. User receives confirmation.

Do not trust the frontend redirect alone as proof of successful payment.

Keep payment integrations in sandbox mode until the appropriate business identity and merchant account are established.

---

# SECTION I — NOTIFICATIONS & MULTILINGUAL SUPPORT

## I1. Supported Notification Channels

- In-app.
- Email.
- PWA/browser push.
- SMS.
- WhatsApp.

Events:
- OTP/login.
- New enquiry.
- RFQ matched.
- RFQ invitation.
- Quotation submitted.
- New message.
- Listing approval/rejection.
- Verification outcome.
- Review or complaint update.
- Subscription change.
- Lead credit activity.

Notification infrastructure must include:
- User preferences.
- Administrator templates.
- Event deduplication.
- Queuing.
- Retries.
- Failed-delivery logging.
- Consent controls.
- Channel enable/disable settings.
- Usage tracking and cost controls.

Paid communication providers should be adapter-based so the platform is not permanently tied to one vendor.

## I2. Languages

Launch languages:
- English.
- Hindi.
- Telugu.

The interface must translate:
- Navigation.
- Buttons.
- Forms.
- Errors.
- Dashboards.
- Account flows.
- System notifications.
- Category labels.
- Public informational pages.

Use maintainable translation catalogs and localized routes.

Seller-written descriptions and messages may remain in the original language. Do not silently auto-translate commercially sensitive prices or specifications.

Additional regional languages should be easy to add later.

---

# SECTION J — TECHNICAL ARCHITECTURE

## J1. Preferred Technology Stack

**Frontend**
- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- Accessible reusable UI components.

**Backend**
- Next.js server-side application layer and API endpoints.
- Modular business-service architecture.
- Runtime input validation.
- Explicit authorization rules.

**Data**
- PostgreSQL.
- Versioned schema migrations.
- Managed database for development/staging as appropriate.
- PostgreSQL full-text search initially.

**Managed Services**
- Supabase is a candidate for database, authentication, storage, and realtime functionality.
- Confirm current capabilities, pricing, and suitability before committing.
- Use provider-independent application adapters where practical.

**Integrations**
- SMS provider.
- Email provider.
- WhatsApp Business integration.
- Payment gateway.
- Object storage.
- Error monitoring.

**Development**
- Git.
- GitHub.
- Node.js.
- Package manager with lockfile.
- Automated tests.
- CI pipeline.
- Staging deployment.

**Mobile**
- Responsive website.
- Installable PWA.
- Shared backend APIs for future Android development.

Do not introduce microservices, message brokers, Kubernetes, or a separate search cluster merely because they are available.

Use a modular monolith initially.

## J2. Logical Application Architecture

Client layer:
- Public website.
- Buyer dashboard.
- Seller dashboard.
- Administrator dashboard.
- PWA.
- Future Android application.

Application layer:
- Authentication.
- Businesses and profiles.
- Listings.
- Categories and locations.
- Search.
- Enquiries.
- RFQs.
- Seller matching.
- Quotations.
- Messaging.
- Reviews.
- Moderation.
- Verification.
- Billing.
- Notifications.
- Migration.
- Configuration.

Infrastructure layer:
- PostgreSQL.
- Storage.
- Realtime transport.
- Search indexes.
- Background jobs.
- External provider adapters.
- Logging and monitoring.

Keep UI components separate from business logic and persistence.

Do not create APIs that simply expose unrestricted database tables.

---

# SECTION K — DATABASE DESIGN

## K1. General Data Standards

- Use UUID primary keys or another consistently selected globally unique identifier strategy.
- Include created and updated timestamps.
- Include relevant actor/audit references for sensitive changes.
- Use foreign keys and appropriate unique constraints.
- Use decimal-safe or integer minor-unit representations for money.
- Prefer controlled enums/reference tables for lifecycle statuses.
- Support pagination on collection queries.
- Index frequently filtered and joined fields.
- Separate sensitive private records from public marketplace projections.
- Define retention and deletion behavior explicitly.
- Preserve historical quotation/payment records according to applicable requirements.

## K2. Identity and Business Tables

`users`
- id
- auth_subject_id
- phone_e164
- preferred_language
- account_status
- created_at
- updated_at

`user_profiles`
- user_id
- display_name
- optional_email
- optional_avatar
- preferred_location
- privacy_preferences

`businesses`
- id
- slug
- display_name
- legal_name_optional
- business_type
- description
- category_id
- location_id
- status
- verification_status
- logo_storage_key
- cover_storage_key
- created_at
- updated_at

`business_members`
- business_id
- user_id
- role
- membership_status

`business_contacts`
- business_id
- phone_e164
- whatsapp_number
- private_email
- visibility_policy
- updated_at

`business_verifications`
- id
- business_id
- document_type
- private_document_key
- review_status
- reviewer_id
- reviewed_at
- rejection_reason

`business_service_areas`
- business_id
- location_id
- coverage_type

## K3. Taxonomy and Listings

`categories`
- id
- parent_id
- type
- slug
- enabled
- restricted
- moderation_policy

`category_translations`
- category_id
- locale
- localized_name
- localized_description

`locations`
- id
- parent_id
- type
- country_code
- state_code
- district
- city
- pin_code
- geographic_coordinates where justified

`listings`
- id
- business_id
- type
- category_id
- slug
- title
- description
- original_language
- listing_status
- pricing_type
- currency
- price_min
- price_max
- published_at
- created_at
- updated_at

`product_details`
- listing_id
- brand
- specifications
- moq
- unit
- availability
- delivery_information

`service_details`
- listing_id
- service_rate_type
- duration_details
- service_specifications
- availability_information

`price_tiers`
- id
- listing_id
- min_quantity
- max_quantity
- price
- unit
- currency

`listing_media`
- id
- listing_id
- storage_key
- media_type
- sort_order

`listing_moderation`
- id
- listing_id
- action
- reason
- reviewer_id
- created_at

## K4. Interaction Tables

`enquiries`
- id
- buyer_id
- business_id
- listing_id_optional
- subject
- message
- quantity_optional
- status
- timestamps

`rfqs`
- id
- buyer_id
- title
- category_id
- requirements
- quantity
- unit
- target_budget
- delivery_location_id
- deadline
- visibility
- status
- timestamps

`rfq_invitations`
- rfq_id
- business_id
- invitation_status
- invited_at

`rfq_matches`
- rfq_id
- business_id
- match_score
- match_reasons
- notification_status

`quotations`
- id
- rfq_id
- business_id
- quotation_number
- revision_number
- total_amount
- currency
- status
- valid_until
- delivery_terms
- payment_terms
- timestamps

`quotation_items`
- quotation_id
- description
- quantity
- unit
- unit_price
- tax_details
- line_total

`conversations`
- id
- context_type
- context_id
- status
- timestamps

`conversation_participants`
- conversation_id
- user_id
- business_id_optional
- participant_role

`messages`
- id
- conversation_id
- sender_id
- body
- attachment_key_optional
- sent_at
- deleted_or_moderated_state

`contact_events`
- id
- viewer_id
- business_id
- listing_id_optional
- event_type
- created_at

## K5. Reputation, Safety, and Business Tables

`reviews`, `review_responses`, `reports`, `report_evidence`, `moderation_actions`, `appeals`, `audit_logs`.

`plans`, `plan_entitlements`, `subscriptions`, `platform_payments`, `invoices`, `credit_ledger`, `advertising_campaigns`, `sponsored_placements`.

`notifications`, `notification_preferences`, `notification_deliveries`, `feature_flags`, `platform_settings`.

`migration_jobs`, `migration_mappings`, `migration_errors`, `seo_redirects`.

The database agent must convert these conceptual entities into actual normalized SQL schema migrations, indexes, constraints, and access policies.

Do not implement every field as unrestricted JSON. JSON fields are acceptable for variable category-specific specifications when validated by an explicit schema.

---

# SECTION L — API DESIGN

## L1. API Principles

- Use versioned endpoints such as `/api/v1/...`.
- Return consistent error structures.
- Validate inputs on the server.
- Enforce authentication and authorization.
- Paginate collection results.
- Rate-limit abuse-sensitive endpoints.
- Use idempotency keys for financial and retry-sensitive operations.
- Never expose internal database credentials.
- Use explicit response DTOs rather than returning raw database records.
- Maintain API documentation suitable for future Android clients.

## L2. Suggested Endpoint Groups

**Authentication**
- `POST /api/v1/auth/otp/request`
- `POST /api/v1/auth/otp/verify`
- `GET /api/v1/me`
- `PATCH /api/v1/me`

**Businesses**
- `POST /api/v1/businesses`
- `GET /api/v1/businesses/:id`
- `PATCH /api/v1/businesses/:id`
- `POST /api/v1/businesses/:id/verification`

**Listings**
- `GET /api/v1/listings`
- `POST /api/v1/listings`
- `GET /api/v1/listings/:id`
- `PATCH /api/v1/listings/:id`
- `POST /api/v1/listings/:id/submit`

**Protected Contact**
- `POST /api/v1/businesses/:id/contact-reveal`

**Enquiries**
- `GET /api/v1/enquiries`
- `POST /api/v1/enquiries`
- `GET /api/v1/enquiries/:id`
- `POST /api/v1/enquiries/:id/reply`

**RFQs**
- `GET /api/v1/rfqs`
- `POST /api/v1/rfqs`
- `GET /api/v1/rfqs/:id`
- `PATCH /api/v1/rfqs/:id`
- `POST /api/v1/rfqs/:id/invitations`
- `GET /api/v1/rfqs/:id/matches`

**Quotations**
- `POST /api/v1/quotations`
- `GET /api/v1/quotations/:id`
- `POST /api/v1/quotations/:id/revisions`
- `POST /api/v1/quotations/:id/withdraw`

**Messaging**
- `GET /api/v1/conversations`
- `GET /api/v1/conversations/:id/messages`
- `POST /api/v1/conversations/:id/messages`

**Reviews and Reports**
- `POST /api/v1/reviews`
- `GET /api/v1/businesses/:id/reviews`
- `POST /api/v1/reports`

**Payments**
- `POST /api/v1/platform-billing/checkout`
- `POST /api/v1/webhooks/payment-provider`

**Administration**
- `GET /api/v1/admin/moderation-queue`
- `POST /api/v1/admin/listings/:id/decision`
- `POST /api/v1/admin/verifications/:id/decision`
- `PATCH /api/v1/admin/feature-flags/:key`
- `POST /api/v1/admin/migrations`
- `GET /api/v1/admin/migrations/:id`

These endpoint names are proposed contracts, not evidence of an implemented API.

The API agent must publish request/response schemas and error codes before dependent frontend agents integrate them.

---

# SECTION M — DATA MIGRATION

## M1. Existing Website

The current public website operates on WordPress and contains useful content and marketplace-related functionality.

The new platform must preserve appropriate existing:
- Users.
- Sellers.
- Business profiles.
- Products.
- Services.
- Categories.
- Images.
- Public pages.
- SEO metadata.
- Relevant enquiries where available.
- Permitted historical records.

Private records require authorized export access.

Do not assume that public website crawling can recover all marketplace data.

## M2. Importer Requirements

Provide an administrator-controlled migration manager supporting:
- WordPress XML.
- CSV.
- Authorized REST API access.
- Structured database exports when authorized.
- Media transfers.
- Field mapping.
- Category remapping.
- Duplicate detection.
- Dry-run previews.
- Batch imports.
- Retry and error reporting.
- Batch-level rollback where feasible.
- Migration logs.
- Source-to-destination ID mapping.

Do not overwrite existing records blindly.

Do not migrate password hashes into a different authentication provider unless the procedure is explicitly supported and security-reviewed. Users may need to register or reverify their mobile credentials.

## M3. SEO Migration

Create a redirect mapping for existing URLs.

Preserve valuable:
- Product URLs.
- Business URLs.
- Category URLs.
- Informational pages.
- Titles and descriptions.
- Canonical relationships.

Generate localized sitemaps, metadata, and structured data where appropriate.

Keep old WordPress operational until migration validation and approved cutover.

---

# SECTION N — SECURITY & COMPLIANCE

## N1. Core Security

Implement:
- Server-side RBAC and resource-level authorization.
- PostgreSQL row-level security where appropriate.
- Secure session handling.
- OTP rate limiting.
- Bot/spam mitigation.
- File upload validation.
- Private verification document storage.
- Signed and expiring private file access.
- CSRF protection where applicable.
- Strict input validation.
- Output escaping.
- Content security controls.
- Webhook signature verification.
- Idempotent payment handling.
- Secrets management.
- Audit logs.
- Backups.
- Backup restore testing.
- Monitoring and incident response preparation.

Every protected endpoint must be tested for unauthorized and cross-user access.

## N2. Privacy

Implement:
- Clear privacy notices.
- Appropriate consent handling.
- Communication preferences and opt-outs.
- Account access and correction processes.
- Account/data deletion workflows according to applicable obligations.
- Retention policies.
- Protected contact details.
- Minimal personal data disclosure.
- Access controls for private messages and identity documents.
- Security incident response procedures.

Before production launch, obtain an appropriate review of applicable Indian privacy, intermediary, consumer protection, telecom messaging, business registration, tax, and payment requirements.

The application must not claim legal compliance based solely on generated policy text.

## N3. Fraud and Abuse

Include:
- Registration rate limiting.
- Repeated-contact reveal detection.
- Suspicious RFQ and enquiry patterns.
- Excessive messaging detection.
- Duplicate or misleading listing detection.
- Review eligibility enforcement.
- Suspicious payment/credit activity monitoring.
- Human-admin escalation and appeals.

---

# SECTION O — PWA, PERFORMANCE & OPERATIONS

## O1. PWA

Implement:
- Web app manifest.
- Appropriate application icons.
- Secure HTTPS deployment.
- Service worker for controlled caching.
- Offline indication.
- Graceful low-connectivity behavior.
- Push notifications where supported.
- Correct installation UX for supported devices.

Do not cache sensitive authenticated responses in publicly shareable or inappropriate caches.

If offline form queuing is implemented, ensure duplicate submissions are prevented and that queued private data is handled securely.

## O2. Performance

Goals:
- Mobile-first performance.
- Largest Contentful Paint at or below 2.5 seconds at the 75th percentile.
- Interaction to Next Paint at or below 200ms.
- Cumulative Layout Shift at or below 0.1.
- Optimized images and fonts.
- Lazy-load noncritical components.
- Paginated result lists.
- Efficient indexed queries.
- Appropriate caching.
- Measured performance under realistic mobile conditions.

Avoid large client-side bundles and heavyweight visual effects.

## O3. SEO

Implement:
- Server-rendered or search-engine-accessible public pages.
- Localized routes.
- Canonical tags.
- Hreflang where appropriate.
- Metadata for products, services, businesses, and categories.
- XML sitemaps.
- Robots rules.
- Breadcrumbs.
- Relevant structured data.
- Stable slugs.
- URL redirects after migration.
- Indexable approved public listings.
- Noindex/private protections for dashboards, conversations, and private RFQs.

Do not create thin or duplicative location pages merely to generate URLs.

## O4. Observability

Provide:
- Structured logs.
- Error reporting.
- Background job metrics.
- Notification delivery status.
- Payment event monitoring.
- Database performance monitoring.
- Migration results.
- System health dashboard.
- Spending/usage alerts where available.

Define incident and recovery procedures before production cutover.

---

# SECTION P — DEVELOPMENT REPOSITORY

## P1. Recommended Structure

Repository: `merchant-of-india`

Recommended top-level layout:

- `src/app` — pages, layouts, server routes.
- `src/components` — shared UI system.
- `src/features/auth` — identity and user profile.
- `src/features/businesses` — seller/business profiles.
- `src/features/listings` — products and services.
- `src/features/search` — search and discovery.
- `src/features/enquiries` — buyer enquiries.
- `src/features/rfqs` — buying requirements.
- `src/features/quotations` — quotations and comparison.
- `src/features/messaging` — conversations.
- `src/features/reviews` — reputation.
- `src/features/verification` — business verification.
- `src/features/moderation` — safety and disputes.
- `src/features/billing` — premium platform services.
- `src/features/notifications` — communication channels.
- `src/features/admin` — administrative operations.
- `src/features/migration` — WordPress data migration.
- `src/lib` — shared infrastructure helpers.
- `src/locales` — translations.
- `supabase/migrations` — database migrations if selected.
- `tests/unit` — unit tests.
- `tests/integration` — integration tests.
- `tests/e2e` — end-to-end browser tests.
- `scripts` — development and migration scripts.
- `docs/architecture` — architecture decisions.
- `docs/api` — API contracts.
- `docs/agents` — agent assignments.
- `docs/runbooks` — operational procedures.
- `public` — static public assets.

Use the conventions of the chosen Next.js version consistently. Avoid an unnecessary monorepo until separate applications justify it.

## P2. Project Documentation

Maintain:
- `README.md`
- `docs/PROJECT_BLUEPRINT.md`
- `docs/ARCHITECTURE.md`
- `docs/API_CONTRACTS.md`
- `docs/DATABASE.md`
- `docs/SECURITY_MODEL.md`
- `docs/DECISIONS.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/AGENT_REGISTRY.md`
- `docs/TEST_PLAN.md`
- `docs/MIGRATION_PLAN.md`
- `docs/DEPLOYMENT_RUNBOOK.md`
- `docs/KNOWN_ISSUES.md`

Each document should be updated when relevant changes are merged.

---

# SECTION Q — MULTI-AGENT DEVELOPMENT SYSTEM

## Q1. Actual Status Versus Proposed Organization

This section specifies how agents and separate chats **should operate**.

It does not claim that the agent team has already been started.

Agent orchestration may be implemented using one capable coding AI, parallel sub-agents, or separate chats coordinated through GitHub.

The source repository and shared documentation are the authoritative collaboration mechanisms.

## Q2. Recommended Agent Team

### Agent A0 — Project Orchestrator / Technical Lead

Owns:
- Overall execution.
- Requirements interpretation.
- Task breakdown.
- Agent assignments.
- Architecture consistency.
- Dependency management.
- PR integration.
- Project status.
- Release readiness.

May not declare a milestone finished without evidence of functioning code and passing tests.

### Agent A1 — Architecture & Database

Owns:
- Domain model.
- PostgreSQL schema.
- Database migrations.
- Data integrity.
- Index strategy.
- Transaction boundaries.
- Data access patterns.
- Architecture decisions.

Deliverables:
- Schema migrations.
- ERD.
- Database documentation.
- Seed data.
- Database tests.

### Agent A2 — UI/UX & Design System

Owns:
- Design tokens.
- Responsive layout.
- Shared components.
- Public navigation.
- Listing cards.
- Mobile behavior.
- Accessibility.
- Homepage and visual standards.

Delivers:
- Component library.
- Page layouts.
- Interaction states.
- Accessibility tests.
- UI screenshots/previews.

### Agent A3 — Authentication & Security

Owns:
- Mobile OTP.
- Sessions.
- User identity.
- Roles.
- Seller activation permissions.
- Contact disclosure protection.
- Authentication policies.
- Authorization test coverage.

Delivers:
- Auth integration.
- Security policies.
- Permission matrix.
- Negative access tests.
- Security review notes.

### Agent A4 — Listings, Categories & Search

Owns:
- Product and service models.
- Listing forms.
- Listing APIs.
- Category hierarchy.
- Locations.
- Search filters.
- Indexes.
- Organic and sponsored result treatment.

Delivers:
- Listing CRUD.
- Public directories.
- Search service.
- Seller search dashboard.
- Tests.

### Agent A5 — RFQ, Enquiry & Quotation Engine

Owns:
- Buyer enquiries.
- Public/private RFQs.
- Seller matching.
- Quotation lifecycle.
- Offer comparison.
- Business lead tracking.

Delivers:
- Workflow services.
- APIs.
- Matching rules.
- Buyer/seller workflow tests.

### Agent A6 — Messaging & Notifications

Owns:
- Conversation threads.
- Realtime messaging.
- In-app notifications.
- Email/SMS/WhatsApp provider adapters.
- Push notifications.
- Background jobs.
- Retry handling.

Delivers:
- Messaging service.
- Notification dispatch service.
- Delivery tracking.
- Messaging UI integration.

### Agent A7 — Administration, Verification & Moderation

Owns:
- Admin dashboard.
- Business verification workflow.
- Listing review.
- Seller trust permissions.
- Complaints.
- Appeals.
- Audit trails.
- Role-based staff tools.

Delivers:
- Administrative workflows.
- Moderation APIs.
- Permission-aware admin interface.
- Audit tests.

### Agent A8 — Monetization & Payments

Owns:
- Subscription plans.
- Entitlements.
- Lead-credit ledger.
- Sponsored listings.
- Advertising management.
- Payment gateway adapter.
- Billing webhooks.

Delivers:
- Billing domain.
- Payment sandbox integration.
- Credit ledger tests.
- Admin revenue controls.

### Agent A9 — WordPress Migration & SEO

Owns:
- Existing website inventory.
- WordPress export formats.
- Migration mapping.
- Importer.
- Duplicate detection.
- Migration validation.
- Redirect planning.
- SEO preservation.

Delivers:
- Migration manager.
- Import logs.
- Dry-run reports.
- Reconciliation tests.
- Redirect mapping.

### Agent A10 — QA, Performance & Accessibility

Owns:
- Unit test standards.
- Integration suites.
- E2E testing.
- Regression testing.
- Accessibility audits.
- Performance tests.
- Release verification.

Delivers:
- Test plan.
- Automated test suites.
- Defect reports.
- Acceptance evidence.

### Agent A11 — DevOps & Release Engineering

Owns:
- Repository configuration.
- CI/CD.
- Environment management.
- Staging deployment.
- Secrets.
- Logs and monitoring.
- Backup and recovery.
- Production release procedure.

Delivers:
- Deployment configuration.
- CI workflow.
- Staging environment.
- Operational runbooks.
- Rollback plan.

---

# SECTION R — HOW AGENTS AND CHATS COORDINATE

## R1. Operating Model

A0 is the integration authority.

Each specialist agent receives a bounded task with:
- Context.
- Dependencies.
- Files it may change.
- Exact requirements.
- Expected API contracts.
- Required tests.
- Acceptance criteria.
- Deliverables.

Agents must not modify unrelated modules.

Agents do not independently change approved architecture without an architecture decision review.

Use Git branches, commits, and pull requests for implementation handoffs.

A separate chat without access to shared files must receive the latest architecture documents, API contracts, and relevant task brief.

## R2. Required Agent Statuses

Track each task as:
- Proposed.
- Ready.
- In Progress.
- Blocked.
- In Review.
- Changes Requested.
- Merged.
- Verified.
- Complete.

A chat response claiming success does not automatically change a feature to Complete.

## R3. Parallel Work Rules

Safe parallel tasks:
- UI components after design tokens are agreed.
- Database schema review and frontend wireframes.
- Notification template design and search UX.
- Migration mapping and public SEO inventory.
- Test planning alongside domain specification.

Tasks requiring dependencies:
- Authenticated dashboards depend on identity contracts.
- Contact reveal depends on authentication, permissions, and protected data schema.
- RFQ matching depends on categories, businesses, and RFQ schema.
- Quotation comparison depends on quotation schema and APIs.
- Billing entitlements depend on account/business ownership.
- Admin moderation depends on listing and review lifecycle contracts.

Avoid multiple agents editing the same files simultaneously.

## R4. Git Collaboration Convention

Suggested branch names:
- `feat/design-system`
- `feat/auth`
- `feat/listings`
- `feat/search`
- `feat/rfq`
- `feat/quotations`
- `feat/messaging`
- `feat/admin`
- `feat/billing`
- `feat/migration`
- `test/security`
- `infra/staging`

All code enters the main branch through reviewed integration.

For a solo AI workflow, use the same discipline even if one model implements several modules sequentially.

## R5. Standard Agent Task Contract

Every agent assignment must contain:

**Task ID:** Unique identifier.

**Agent:** Responsible specialist.

**Objective:** One independently testable outcome.

**Dependencies:** Required prior modules or contracts.

**Scope:** Exact code areas and behaviors.

**Out of Scope:** What must not be changed.

**Interfaces:** APIs, data schemas, and events used.

**Security Requirements:** Authentication, authorization, validation.

**Test Requirements:** Unit, integration, E2E as appropriate.

**Acceptance Criteria:** Observable completion conditions.

**Deliverables:** Code, migrations, tests, documentation, PR.

**Blockers:** Anything preventing completion.

## R6. Standard Agent Completion Report

Each agent must report:

1. Task ID.
2. Implementation summary.
3. Files created or modified.
4. Database migrations included.
5. Public or internal APIs changed.
6. Tests executed and results.
7. Security implications.
8. Known limitations.
9. Integration requirements.
10. Git branch and commit/PR reference when available.
11. Status: Ready for Review, Blocked, or Not Complete.

Do not hide incomplete integration behind a polished UI preview.

## R7. Agent Communication Rules

Agents exchange durable artifacts, not vague conversational assumptions.

Examples:
- Database agent publishes the `RFQ` schema before the RFQ agent starts persistence.
- RFQ agent publishes quotation endpoint contracts before the buyer dashboard implements comparison.
- Auth agent publishes contact disclosure rules before frontend implements View Phone Number.
- Billing agent publishes entitlement logic before seller premium features are enabled.
- QA agent signs off on access-control scenarios before integration is considered verified.

When agent proposals conflict, A0 records a decision in `docs/DECISIONS.md` and informs affected agents.

## R8. Integration Policy

No feature is merged solely on the basis of a visual demonstration.

Required:
- Actual code.
- Passing tests.
- Lint/typecheck.
- Applicable authorization tests.
- Compatible database migrations.
- API contract alignment.
- Documentation updates.
- Staging validation where applicable.

Merge small, reviewable changes to reduce conflicts.

---

# SECTION S — IMPLEMENTATION ORDER

## Stage 0 — Repository and Architecture

Deliver:
- Repo and development scripts.
- README.
- Architecture decision records.
- Environment variable templates.
- UI conventions.
- Initial database model.
- CI pipeline.
- Coding standards.
- Agent work registry.

Exit: Reproducible development environment and successful baseline build.

## Stage 1 — Design System and App Shell

Deliver:
- Shared UI primitives.
- Branding system.
- Responsive navigation.
- Locale structure.
- Homepage shell.
- Buyer/seller/admin layout shells.
- Loading and error states.

Exit: Clean, responsive UI foundation.

## Stage 2 — Identity, Businesses, and Listings

Deliver:
- OTP-backed registration.
- Buyer profile.
- Seller activation.
- Business profiles.
- Product and service CRUD.
- Category and location system.
- Moderation states.
- Public listing pages.
- Protected contact reveal.

Exit: Real registered seller can submit a listing, admin can approve it, and real registered buyer can discover and contact that seller.

## Stage 3 — Core Business Interactions

Deliver:
- Enquiries.
- Buyer RFQs.
- Public/private RFQ workflows.
- Seller matching.
- Quotations.
- Comparison.
- Messages.
- Lead events and dashboards.

Exit: Buyer can post a real RFQ, receive offers, compare them, and message eligible sellers.

## Stage 4 — Trust and Administration

Deliver:
- Seller verification.
- Review eligibility.
- Reputation metrics.
- Complaint workflows.
- Moderation dashboard.
- Appeals.
- Staff roles.
- Audit logs.

Exit: Marketplace trust processes work end-to-end.

## Stage 5 — Monetization

Deliver:
- Plans.
- Subscriptions.
- Entitlements.
- Lead credits.
- Advertising.
- Sponsored listings.
- Payment sandbox.
- Configurable revenue activation.

Exit: Marketplace-service payments and entitlements function reliably in a test environment.

## Stage 6 — Multilingual and PWA Experience

Deliver:
- English, Hindi, Telugu.
- Search dictionaries.
- Locale routes.
- Responsive optimization.
- PWA installation.
- Push notifications.
- Email/SMS/WhatsApp adapters.
- Notification preferences.

Exit: Agreed interfaces and notifications work across applicable languages and supported devices.

## Stage 7 — Migration and SEO

Deliver:
- Importer UI.
- WordPress mapping.
- Sample migration runs.
- Duplicate handling.
- Redirect rules.
- Localized sitemap.
- SEO checks.

Exit: Representative approved WordPress data migrates correctly and can be reconciled.

## Stage 8 — Launch Preparation

Deliver:
- Functional E2E tests.
- Permission and security tests.
- Accessibility checks.
- Performance checks.
- Monitoring.
- Backup/restore tests.
- Legal/compliance review checkpoints.
- Deployment and rollback runbooks.

Exit: All launch-critical scenarios pass, required operating services are configured, and launch is explicitly authorized.

Internal stages may be developed and tested individually. Public release occurs when the complete agreed launch scope is ready.

---

# SECTION T — CRITICAL ACCEPTANCE TESTS

The complete application must demonstrate at least the following:

**Authentication**
- An unregistered visitor can browse approved public listings.
- An unregistered visitor cannot retrieve private seller contact information.
- OTP registration works with a real provider in the appropriately configured environment.
- A buyer can activate seller status without creating a second personal account.

**Listings**
- A seller can create and save a draft product.
- A seller can create a service listing.
- A new seller's first listings enter moderation.
- An administrator can approve/reject listings.
- Rejected listings show a reason.
- A published listing appears in search.

**Search**
- Product and service searches return relevant indexed data.
- Location filters work.
- Category filters work.
- Search handles expected English/Hindi/Telugu mappings.
- Sponsored results are explicitly identified.

**Contact Protection**
- Public HTML contains no private contact number.
- Anonymous API access cannot retrieve private contact.
- Authorized contact reveal succeeds and is recorded.
- An authenticated but ineligible account cannot bypass access rules.

**RFQs**
- Buyer creates public RFQ.
- Buyer creates private RFQ.
- Only eligible invitees can see private RFQ.
- Matching returns relevant seller candidates.
- Seller submits quotation.
- Buyer compares quotations.
- Unauthorized user cannot retrieve a private quote.

**Messaging**
- Authorized participants exchange messages.
- Messages remain private.
- Cross-account access attempts fail.
- Report/block actions function.

**Reviews**
- User without qualifying interaction cannot submit review.
- Eligible user can submit review.
- Seller can respond.
- Admin can moderate and handle appeals.

**Billing**
- Successful signed payment webhook grants correct entitlement.
- Duplicate webhook does not double-credit.
- Failed payment does not grant benefit.
- Feature flags actually disable paid functionality when configured.

**Migration**
- Sample WordPress data imports without duplicate creation on repeated runs.
- Images and categories map correctly.
- Failed records are reported.
- Import logs show reconciliation counts.
- Redirect mapping can be tested.

**Operations**
- Production build passes.
- Tests pass in CI.
- Backup can be restored.
- Sensitive secrets are not exposed.
- Logs do not leak OTPs or private information.
- PWA installation works on supported test devices.
- Public pages are accessible and indexable.
- Authenticated dashboards cannot be indexed or opened anonymously.

---

# SECTION U — QUALITY GATES & DEFINITION OF DONE

A feature is complete only when:

1. Business requirement implemented.
2. Database changes applied and tested.
3. API contract implemented.
4. Frontend integrated.
5. Permission checks enforced.
6. Loading, empty, success, and error states covered.
7. Validation and error handling present.
8. Responsive behavior tested.
9. Localization handled where applicable.
10. Unit and integration tests pass.
11. Relevant E2E tests pass.
12. Security regressions checked.
13. Documentation updated.
14. Changes merged to the main codebase.
15. Feature demonstrated using real application state.
16. No high-severity unresolved defect remains.

Distinguish these status labels:
- Not Started.
- UI Prototype Only.
- Backend Implemented.
- Integrated.
- Tested.
- Production Ready.
- Deployed.

Never conflate UI Prototype Only with Production Ready.

---

# SECTION V — DEVELOPMENT ENVIRONMENT

The project owner has:

**Hardware:** MacBook Air M1 (2020), 8GB RAM.  
**Knowledge:** Basic familiarity with WordPress, domains, and hosting.  
**Development preference:** AI performs most implementation; owner reviews decisions and tests behavior.  
**Budget:** Minimize initial expenditure.

Recommended:
- VS Code or equivalent AI-capable editor.
- Node.js supported LTS version.
- Git and GitHub.
- Lightweight development configuration.
- Managed development database if appropriate.
- Cloud AI services rather than large local language models.
- Separate staging environment.
- No uncontrolled modifications to the existing public site.

Document every setup step and environment dependency.

Avoid requiring heavy local containers where lightweight alternatives are available.

---

# SECTION W — OPEN DECISIONS

The following are not finalized:

- Legal operating entity.
- Production hosting provider.
- Database hosting provider.
- SMS OTP provider.
- WhatsApp provider.
- Payment gateway.
- Precise seller subscription prices.
- Paid lead pricing.
- Moderation thresholds for established sellers.
- Data retention schedules.
- Full WordPress database/export availability.
- Final branding relationship between Merchant of India and Business India.
- Real production traffic and capacity requirements.

Engineering should use configurable, testable interfaces where possible.

Do not invent binding decisions or production credentials.

Issues that require the owner to approve expenses or take legal responsibility must be clearly escalated.

---

# SECTION X — PROJECT MANAGEMENT AND REPORTING

## X1. Progress Dashboard

Track each module:

| Module | Assigned Agent | Status | Tests | Blockers |
|---|---|---|---|---|
| Foundation | A0/A11 | To establish | Pending | Repo access |
| Database | A1 | To establish | Pending | Architecture selection |
| Design System | A2 | To establish | Pending | None |
| Authentication | A3 | To establish | Pending | Auth provider |
| Listings/Search | A4 | To establish | Pending | Schema/auth |
| RFQ/Quotations | A5 | To establish | Pending | Business schema |
| Messaging | A6 | To establish | Pending | Identity/API |
| Administration | A7 | To establish | Pending | Core domains |
| Billing | A8 | To establish | Pending | Gateway selection |
| Migration | A9 | To establish | Pending | Authorized exports |
| QA | A10 | To establish | Pending | Functional implementation |
| Deployment | A11 | To establish | Pending | Hosting decision |

Statuses above represent a fresh-build baseline, not the verified condition of any separate Work implementation.

## X2. Reporting Cadence

After each meaningful integrated task, the orchestrator reports:
- What was built.
- Which modules changed.
- What has been tested.
- What failed.
- What remains incomplete.
- What requires an owner decision.
- What task should be implemented next.

Avoid vague progress claims such as "the backend is almost done" without evidence.

## X3. Final Deliverables

The receiving AI should deliver:
1. Full source repository.
2. Working website.
3. Working buyer dashboard.
4. Working seller dashboard.
5. Working administrator dashboard.
6. Database schema and migrations.
7. API documentation.
8. Authentication and authorization system.
9. Search and marketplace workflows.
10. Messaging and notification services.
11. RFQ and quotation workflows.
12. Monetization infrastructure.
13. WordPress migration manager.
14. PWA.
15. English, Hindi, and Telugu interface.
16. Automated tests.
17. Deployment configuration.
18. Security and operating documentation.
19. Configuration and environment variable guide.
20. Administrator manual.
21. Migration and launch runbooks.
22. Known limitations and unresolved risks report.

---

# SECTION Y — FINAL MASTER INSTRUCTION

Build Merchant of India as a **real, integrated, scalable buyer–seller connection marketplace** for India.

Do not turn it into a conventional online shopping store.

Do not stop after creating attractive pages.

Use the product model, business workflows, design system, API contracts, database requirements, and agent collaboration procedures in this blueprint.

Start by checking for an existing repository and implementation artifacts. Establish what is actually complete before replacing any work.

Set up the development foundation, allocate bounded tasks to agents, implement modules in dependency order, integrate them through agreed contracts, and verify them through tests.

Preserve the current WordPress website and its useful data until the new application is ready for an authorized migration and cutover.

For every feature, prioritize correctness, privacy, security, usability, maintainability, and operating cost.

The public launch target is a complete B2B + B2C product and professional-services marketplace with integrated buyer/seller discovery, contact reveal, enquiries, RFQs, quotations, messaging, moderation, reputation, multilingual support, PWA access, and configurable monetization.

**Do not mark the project finished until the agreed acceptance tests are demonstrably satisfied and the production release has been explicitly approved.**
