# Rupy.AI Zero-Cost Service Limits (`docs/COSTS.md`)

| Need | Service | Free limit / catch |
|------|---------|--------------------|
| Backend (Auth, DB, Storage, Edge Functions) | Supabase Free | 500 MB database; pauses after 7 days low activity |
| OTP email delivery | Resend Free (custom SMTP for Supabase Auth) | 100 emails/day, 3,000 emails/month |
| DNS, TLS, bot protection | Cloudflare Free + Turnstile | Requires owning a domain |
| Web hosting | Cloudflare Pages | Free tier |
| Domain | GitHub Student Developer Pack offer | Free for first year only; renewal fee applies afterward |
| Local AI model | `llama.cpp` sidecar on user's PC | Zero cloud cost |

No paid services or credit cards are required to run Rupy.AI locally or in guest mode.
