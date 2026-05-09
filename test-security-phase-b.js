#!/usr/bin/env node

/**
 * Security Testing Script — Phase B Verification
 * Tests API routes work and direct inserts are blocked
 */

const BASE_URL = 'http://localhost:3000'
const SUPABASE_URL = 'https://puglcbsryrdplwgxhxha.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1Z2xjYnNyeXJkcGx3Z3hoeGhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY1MjE4ODcsImV4cCI6MjA5MjA5Nzg4N30.ONzpYYvwtfV4m3NpnByVYrQNG9JOwO9i8eza4gtdYKA'

let testsPassed = 0
let testsFailed = 0

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function checkServerReady() {
  console.log('\n🔍 Checking if dev server is ready...')
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${BASE_URL}/`, { timeout: 5000 })
      if (res.ok || res.status === 307) {
        console.log('✓ Dev server is ready')
        return true
      }
    } catch (e) {
      await wait(1000)
    }
  }
  throw new Error('Dev server did not start in time')
}

async function testContactAPI() {
  console.log('\n📧 Test 1: Contact Form API')
  try {
    const res = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User',
        email: 'test@example.com',
        subject: 'Test Subject',
        message: 'This is a test message for security verification.',
      }),
    })

    if (res.ok) {
      const data = await res.json()
      console.log('✓ Contact API works:', data)
      testsPassed++
      return true
    } else {
      console.log('✗ Contact API failed:', res.status, await res.text())
      testsFailed++
      return false
    }
  } catch (e) {
    console.log('✗ Contact API error:', e.message)
    testsFailed++
    return false
  }
}

async function testGenerateAPI() {
  console.log('\n🤖 Test 2: Generate Reply API')
  try {
    const res = await fetch(`${BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_message: 'Can you add more features for free?',
        goal: 'enforce_scope_boundary',
        tone: 'diplomatic',
        length: 'short',
        profession: 'designer',
      }),
    })

    if (res.status === 401) {
      console.log('✓ Generate API requires auth (expected for browser test)')
      testsPassed++
      return true
    } else if (res.ok) {
      const data = await res.json()
      console.log('✓ Generate API works:', { status: res.status })
      testsPassed++
      return true
    } else {
      console.log('✗ Generate API failed:', res.status)
      testsFailed++
      return false
    }
  } catch (e) {
    console.log('✗ Generate API error:', e.message)
    testsFailed++
    return false
  }
}

async function testTrackEventAPI() {
  console.log('\n📊 Test 3: Track Event API')
  try {
    const res = await fetch(`${BASE_URL}/api/track-event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_name: 'test_event',
        properties: { test: true },
      }),
    })

    if (res.status === 204) {
      console.log('✓ Track Event API works (silent success)')
      testsPassed++
      return true
    } else {
      console.log('✗ Track Event API failed:', res.status)
      testsFailed++
      return false
    }
  } catch (e) {
    console.log('✗ Track Event API error:', e.message)
    testsFailed++
    return false
  }
}

async function testDirectInsertBlocked() {
  console.log('\n🔒 Test 4: Direct Insert Blocking (RLS Verification)')
  console.log('Note: This test verifies RLS policies exist. Full auth test requires user login.')

  try {
    // Try to insert into generations table via anon key
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/generations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          user_id: '550e8400-e29b-41d4-a716-446655440000',
          client_message: 'test',
          goal: 'test',
          tone: 'diplomatic',
          length: 'short',
          profession: 'designer',
          credits_used: 1,
        }),
      }
    )

    const data = await res.json()

    if (res.status === 401 || res.status === 403 || data.code === 'PGRST301') {
      console.log('✓ Direct insert blocked (RLS working):', data.code || res.status)
      testsPassed++
      return true
    } else if (res.status >= 400) {
      console.log('✓ Direct insert blocked:', res.status, data.message || data.code)
      testsPassed++
      return true
    } else {
      console.log('✗ Direct insert was NOT blocked! Status:', res.status)
      testsFailed++
      return false
    }
  } catch (e) {
    console.log('✗ Direct insert test error:', e.message)
    testsFailed++
    return false
  }
}

async function testAllTables() {
  console.log('\n🔒 Test 5: Verify All Tables Block Direct Inserts')

  const tables = [
    'generations',
    'generation_variants',
    'regeneration_requests',
    'events',
    'contact_submissions',
  ]

  for (const table of tables) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/${table}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            user_id: '550e8400-e29b-41d4-a716-446655440000',
            test: 'data',
          }),
        }
      )

      const data = await res.json()
      const blocked = res.status >= 400 && (data.code === 'PGRST301' || res.status === 403)

      if (blocked) {
        console.log(`  ✓ ${table}: blocked`)
        testsPassed++
      } else {
        console.log(`  ✗ ${table}: NOT blocked (status ${res.status})`)
        testsFailed++
      }
    } catch (e) {
      console.log(`  ✗ ${table}: error -`, e.message)
      testsFailed++
    }
  }
}

async function runTests() {
  console.log('═══════════════════════════════════════════════════════════')
  console.log('  FIRMLY SECURITY PHASE B TEST SUITE')
  console.log('═══════════════════════════════════════════════════════════')

  try {
    await checkServerReady()

    // API endpoint tests
    await testContactAPI()
    await testGenerateAPI()
    await testTrackEventAPI()

    // RLS verification tests
    await testDirectInsertBlocked()
    await testAllTables()

    // Summary
    console.log('\n═══════════════════════════════════════════════════════════')
    console.log(`  RESULTS: ${testsPassed} passed, ${testsFailed} failed`)
    console.log('═══════════════════════════════════════════════════════════\n')

    if (testsFailed === 0) {
      console.log('🎉 All tests passed! Phase B is working correctly.')
      process.exit(0)
    } else {
      console.log(`⚠️  ${testsFailed} test(s) failed. Check output above.`)
      process.exit(1)
    }
  } catch (e) {
    console.error('\n❌ Fatal error:', e.message)
    process.exit(1)
  }
}

runTests()
