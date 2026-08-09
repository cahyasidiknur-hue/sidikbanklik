/**
 * Direct client -> Netlify Function -> Google Apps Script bridge.
 *
 * This module intentionally has NO database imports and NO dependency on
 * Neon/Netlify DB. It only forwards a mutation payload to the Netlify
 * function, which forwards it to GOOGLE_SCRIPT_URL.
 */

export type GoogleSheetMutation = {
  reference: string
  type: 'TRANSFER' | 'DEPOSIT' | 'WITHDRAW' | 'QRIS' | string
  fromAccount?: string
  toAccount?: string
  amount: number
  balance?: number
  status: string
  fee?: number
  description?: string
  transferType?: string
  bankCode?: string
  method?: string
  merchantName?: string
  createdAt?: string | Date
  [key: string]: unknown
}

export async function sendMutationToGoogleSheet(
  data: GoogleSheetMutation,
): Promise<{ success: boolean; googleStatus?: number; error?: string }> {
  try {
    const response = await fetch('/.netlify/functions/googleSheetsLogger', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...data,
        event:
          data.type === 'DEPOSIT' || data.type === 'WITHDRAW'
            ? 'MUTASI'
            : String(data.type || 'MUTASI').toUpperCase(),
        createdAt:
          data.createdAt instanceof Date
            ? data.createdAt.toISOString()
            : data.createdAt,
      }),
    })

    const text = await response.text()
    let result: Record<string, unknown> = {}

    try {
      result = JSON.parse(text)
    } catch {
      result = { raw: text }
    }

    if (!response.ok) {
      console.error('[Google Sheets] HTTP error', response.status, result)
      return {
        success: false,
        googleStatus: response.status,
        error: String(result.error ?? result.googleResponse ?? text),
      }
    }

    console.log('[Google Sheets] mutation sent', result)
    return {
      success: result.success !== false,
      googleStatus:
        typeof result.googleStatus === 'number'
          ? result.googleStatus
          : response.status,
    }
  } catch (error) {
    // Logging is deliberately non-blocking for the banking transaction.
    console.error('[Google Sheets] request failed', error)
    return {
      success: false,
      error: String(error),
    }
  }
}
