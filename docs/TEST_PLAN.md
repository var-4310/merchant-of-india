# QUALITY ASSURANCE & TEST PLAN — MERCHANT OF INDIA

**Owner:** Agent A10 (QA, Security, Accessibility) in collaboration with Agent A0 (Lead Orchestrator)  
**Document Version:** 1.0  
**Scope:** Automated testing, security assurance, accessibility, and performance benchmarks.

---

## 1. Test Levels & Strategy

1. **Unit & Domain Logic Tests:**
   - Input validation (Zod schemas).
   - Price calculation, GST formatting, quotation totals.
   - Access control evaluation (RBAC matrix).

2. **API Integration Tests:**
   - Authentication flow (OTP generation, rate limiting, token validation).
   - Business & Listing CRUD with status transition constraints.
   - Contact shielding: Ensure unauthenticated requests return 401/403 and never leak phone/WhatsApp in listing payloads.
   - RFQ creation, quote submission, and quote acceptance.

3. **End-to-End (E2E) Browser Tests (Playwright):**
   - Buyer registration & login via OTP.
   - Seller business onboarding.
   - Product & service listing publishing flow.
   - Buyer submitting an RFQ and receiving a seller quotation.
   - Admin moderation of flagged listings and KYC verification.

4. **Security & Vulnerability Audits:**
   - OWASP Top 10 coverage (SQLi, IDOR, XSS, CSRF, sensitive data exposure).
   - Rate limiting on SMS/OTP endpoints to prevent billing exhaustion.
   - Strict server-side authorization on all mutation routes.

5. **Accessibility & Responsive Standards:**
   - WCAG 2.1 AA compliance for colors, buttons, keyboard navigation, and screen reader labels.
   - Responsive verification: 360px mobile view, 768px tablet, 1280px desktop.

---

## 2. Test Execution Commands & Verification Gates

```bash
# Unit & integration tests
npm run test

# Type checking
npm run type-check

# Linting & code style
npm run lint

# E2E test suite
npm run test:e2e
```

**Zero Regression Policy:** No feature branch may be integrated by A0 without passing unit tests and static type checks.
