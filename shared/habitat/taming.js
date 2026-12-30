/** Bond stages and the petting reaction for each taming level. */

export const TRUST_START = 15

export function clampTrust(value) {
  return Math.min(100, Math.max(0, Math.round(Number(value) || 0)))
}

export function trustStage(value) {
  const trust = clampTrust(value)
  if (trust >= 70) return { id: 'close', label: '超親人', hint: '超親人給摸' }
  if (trust >= 40) return { id: 'familiar', label: '慢慢熟悉', hint: '慢慢熟悉' }
  return { id: 'wary', label: '警戒期', hint: '怕生會躲' }
}

export function pettingResponse(bond, name) {
  const who = String(name || '').trim() || '鼠寶'
  const stage = trustStage(bond).id
  if (stage === 'wary') {
    return {
      stage,
      bond: 0,
      reason: 'dodge',
      message: `${who} 還在警戒期，被摸了一下嚇到小跑步躲開了…先餵零食或輕輕陪伴慢慢建立信任吧！`,
    }
  }
  if (stage === 'familiar') {
    return {
      stage,
      bond: 1,
      reason: 'sniff',
      message: `${who} 聞了聞你的手，沒有逃走，慢慢開始習慣你了。`,
    }
  }
  return {
    stage: 'close',
    bond: 2,
    reason: 'stroke',
    message: `${who} 主動靠過來軟軟趴平撒嬌，超享受被你摸摸！`,
  }
}
