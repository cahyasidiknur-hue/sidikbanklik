type NetlifyEvent = {
  httpMethod?: string
  body?: string | null
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod === 'GET') {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: true,
        message: 'Google Sheets Logger aktif',
      }),
    }
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: false,
        error: 'Method Not Allowed',
      }),
    }
  }

  try {
    // Prefer the Netlify environment variable. The fallback keeps this
    // integration working if the variable was added after the deployment
    // or is missing from the active deploy context.
    const googleScriptUrl =
      process.env.GOOGLE_SCRIPT_URL?.replace(/^GOOGLE_SCRIPT_URL=/, '').trim() ||
      'https://script.google.com/macros/s/AKfycbytjyeyRgd66-DSSviTDizD-Y2f9bRLmQ_KsXl4_d_6YBlaA0NYZafJ5HPIPbhfQclJ/exec'

    console.log(
      'GOOGLE_SCRIPT_URL source:',
      process.env.GOOGLE_SCRIPT_URL ? 'environment variable' : 'fallback'
    )

    const incoming = JSON.parse(event.body || '{}')

    // Apps Script requires an `event` value from its allow-list.
    // Keep the original `type` for the spreadsheet, while normalising
    // deposit/withdraw into the generic MUTASI event.
    const rawEvent = String(
      incoming.event || incoming.type || 'MUTASI',
    ).trim().toUpperCase()

    const allowedEvents = new Set([
      'LOGIN',
      'TRANSFER',
      'QRIS',
      'MUTASI',
      'REGISTRASI',
    ])

    const eventType =
      rawEvent === 'DEPOSIT' || rawEvent === 'WITHDRAW'
        ? 'MUTASI'
        : allowedEvents.has(rawEvent)
          ? rawEvent
          : 'MUTASI'

    const data = {
      ...incoming,
      event: eventType,
    }

    console.log('Forwarding payload:', JSON.stringify(data))

    const response = await fetch(googleScriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })

    const responseText = await response.text()

    console.log('Google Apps Script status:', response.status)
    console.log('Google Apps Script response:', responseText)

    let googleResult: Record<string, unknown> = {}
    try {
      googleResult = JSON.parse(responseText)
    } catch {
      googleResult = { raw: responseText }
    }

    // Apps Script can return HTTP 200 even when doPost() returns
    // { success: false, error: ... }. Do not treat HTTP 200 alone
    // as a successful spreadsheet write.
    const googleSuccess =
      response.ok && googleResult.success !== false

    return {
      statusCode: googleSuccess ? 200 : 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: googleSuccess,
        googleStatus: response.status,
        googleResponse: googleResult,
      }),
    }
  } catch (error) {
    console.error('Google Sheets Logger error:', error)

    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: false,
        error: String(error),
      }),
    }
  }
}
