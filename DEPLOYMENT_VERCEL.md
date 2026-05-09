# Vercel Deployment Guide — Firmly

## Why Vercel?

Vercel is made by the creators of Next.js. Your app gets auto-optimized, no configuration files needed, and deploys in minutes.

---

## Step 1: Pre-Deployment Checklist

- [ ] All changes committed to git (`git status` shows clean)
- [ ] `.env.local` is in `.gitignore` (secrets never in git)
- [ ] Build passes locally: `npm run build`
- [ ] No console errors: `npm run dev`

---

## Step 2: Create Vercel Account

1. Go to [https://vercel.com/signup](https://vercel.com/signup)
2. Sign up with GitHub (simplest option)
3. Authorize Vercel to access your GitHub account

---

## Step 3: Deploy Your Project

### Option A: Via Vercel UI (Easiest)

1. Go to [https://vercel.com/new](https://vercel.com/new)
2. Select your GitHub repository (`firmly`)
3. Vercel auto-detects it's a Next.js project ✓
4. Click **"Deploy"**

That's it. Your app is live in ~2-3 minutes.

### Option B: Via Vercel CLI

```bash
npm i -g vercel
vercel login
vercel
# Follow prompts, choose your project folder
```

---

## Step 4: Add Environment Variables

After your first deploy, add your secrets:

1. Go to your project on [vercel.com](https://vercel.com/dashboard)
2. Click **"Settings"** → **"Environment Variables"**
3. Add these variables (copy from your `.env.local`):

```
ANTHROPIC_API_KEY = sk-ant-...
NEXT_PUBLIC_SUPABASE_URL = https://puglcbsryrdplwgxhxha.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY = eyJhbGci...
STRIPE_SECRET_KEY = sk_test_...
STRIPE_WEBHOOK_SECRET = whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = pk_test_...
STRIPE_STARTER_PRICE_ID = price_...
STRIPE_PRO_PRICE_ID = price_...
NEXT_PUBLIC_APP_URL = https://your-vercel-domain.vercel.app
```

**Important:** Select which environments get each variable:
- **Production** (live site): all variables
- **Preview** (pull request previews): all variables  
- **Development** (local `vercel env pull`): all variables

4. Click **"Save"**
5. Redeploy: **Deployments** → click latest → **Redeploy**

---

## Step 5: Verify Deployment

After redeploy, test your app:

1. ✓ Visit your Vercel URL (shown on dashboard)
2. ✓ Test contact form submission
3. ✓ Test generate reply (requires auth)
4. ✓ Test history page
5. ✓ Verify credits deduct
6. ✓ Check Supabase logs for errors

---

## Step 6: Connect Your Domain (Optional)

1. **In Vercel:** Settings → Domains → Add
2. **In your domain registrar:** Point nameservers to Vercel
3. SSL certificate auto-generates (free)

---

## Step 7: Configure Stripe Webhooks (Important)

Your Stripe webhook endpoint needs to point to your live domain:

1. Go to [dashboard.stripe.com/webhooks](https://dashboard.stripe.com/webhooks)
2. Update webhook URL to: `https://your-vercel-domain.vercel.app/api/webhooks/stripe`
3. Redeploy after updating

---

## Auto-Deploy on Every Push

Once connected, this happens automatically:

- Push to `main` branch → Vercel builds → live in ~2 min
- Push to any other branch → preview deployment (shareable URL)
- Pull requests → automatic preview (Vercel bot comments)

No manual steps needed. Just `git push`.

---

## Common Issues & Fixes

### Issue: Build fails
**Check:** Vercel build logs show the error
```bash
# Test locally first
npm run build
npm run start
```

### Issue: Environment variables not working
**Fix:**
1. Verify variables are added in Vercel dashboard
2. Redeploy after adding variables
3. Check variable names match exactly (case-sensitive)

### Issue: Supabase connection fails
**Fix:**
- Verify `NEXT_PUBLIC_SUPABASE_URL` is correct
- Check `SUPABASE_SERVICE_ROLE_KEY` is added (for API routes)
- Ensure Supabase project is live

### Issue: Images not loading
**Vercel has built-in Image Optimization** — Next.js handles this automatically. No configuration needed.

---

## Monitoring & Logs

1. **Build logs:** Deployments tab → click deployment → "View build logs"
2. **Runtime logs:** Deployments tab → "View function logs" or "View logs"
3. **Errors:** Check browser console on your live site

---

## Rollback if Needed

If a deploy goes wrong:
1. Go to Deployments tab
2. Find the previous good deployment
3. Click the three dots → **"Promote to Production"**

Your site is immediately rolled back.

---

## Final Checklist Before Going Live

- [ ] All migrations applied to Supabase
- [ ] Environment variables added in Vercel
- [ ] `.env.local` is in `.gitignore`
- [ ] Build passes locally
- [ ] Tests pass (`npm run test`)
- [ ] Site is live and responding
- [ ] Contact form works
- [ ] Generate reply works
- [ ] Credits deduct correctly
- [ ] Stripe webhooks configured
- [ ] Custom domain set up (optional)
- [ ] ANTHROPIC_API_KEY is valid (check Anthropic billing)

---

## That's It

You're deployed. Push to main, and your changes are live in minutes.

Vercel handles everything else — image optimization, caching, CDN, SSL, monitoring. Just build great features.

🚀 Ship it!
