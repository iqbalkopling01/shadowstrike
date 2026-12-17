const STATE_COLORS = {
  idle: '#8ea3b8',
  open: '#45d1c3',
  guard: '#f2ca63',
  windup: '#fb8c57',
  attack: '#ef5b71',
  recover: '#9e7ae1',
  stunned: '#75d77f',
  defeated: '#5d6874',
}

export function getEnemyPresentation(
  enemyState,
  activeEnemyAttack
) {
  return {
    color:
      STATE_COLORS[enemyState] ??
      STATE_COLORS.idle,
    attackActive:
      Boolean(
        activeEnemyAttack &&
        !activeEnemyAttack.dodged
      ),
  }
}

export function drawEnemy(
  context,
  width,
  height,
  enemyState,
  activeEnemyAttack
) {
  context.clearRect(0, 0, width, height)

  if (!width || !height) {
    return
  }

  const presentation =
    getEnemyPresentation(
      enemyState,
      activeEnemyAttack
    )
  const scale =
    Math.min(width, height) * 0.16
  const centerX = width * 0.7
  const centerY = height * 0.53
  const attackOffset =
    presentation.attackActive
      ? scale * 0.42
      : 0

  context.save()
  context.globalAlpha =
    enemyState === 'defeated'
      ? 0.35
      : 0.88
  context.strokeStyle = presentation.color
  context.fillStyle = presentation.color
  context.lineWidth = Math.max(4, scale * 0.12)
  context.lineCap = 'round'

  context.beginPath()
  context.arc(
    centerX,
    centerY - scale * 1.4,
    scale * 0.32,
    0,
    Math.PI * 2
  )
  context.fill()

  context.fillRect(
    centerX - scale * 0.28,
    centerY - scale,
    scale * 0.56,
    scale * 1.05
  )

  context.beginPath()
  context.moveTo(
    centerX - scale * 0.24,
    centerY - scale * 0.75
  )
  context.lineTo(
    centerX - scale * 0.72,
    centerY - scale * 0.32
  )
  context.lineTo(
    centerX - scale * 0.48,
    centerY - scale * 0.04
  )
  context.moveTo(
    centerX + scale * 0.24,
    centerY - scale * 0.75
  )
  context.lineTo(
    centerX + scale * 0.62 + attackOffset,
    centerY - scale * 0.36
  )
  context.lineTo(
    centerX + scale * 0.4 + attackOffset,
    centerY - scale * 0.08
  )
  context.stroke()

  context.beginPath()
  context.moveTo(
    centerX - scale * 0.18,
    centerY + scale * 0.02
  )
  context.lineTo(
    centerX - scale * 0.38,
    centerY + scale * 0.9
  )
  context.moveTo(
    centerX + scale * 0.18,
    centerY + scale * 0.02
  )
  context.lineTo(
    centerX + scale * 0.38,
    centerY + scale * 0.9
  )
  context.stroke()

  if (presentation.attackActive) {
    context.globalAlpha = 0.28
    context.beginPath()
    context.arc(
      centerX + scale * 0.82,
      centerY - scale * 0.22,
      scale * 0.35,
      0,
      Math.PI * 2
    )
    context.fill()
  }

  context.restore()
}
