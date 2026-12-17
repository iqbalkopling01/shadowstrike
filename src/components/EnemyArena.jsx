import {
  useEffect,
  useRef,
} from 'react'

import {
  drawEnemy,
} from '../game/enemyRenderer'

export default function EnemyArena({
  enemyState,
  activeEnemyAttack,
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')

    if (!canvas || !context) {
      return undefined
    }

    function render() {
      const bounds =
        canvas.getBoundingClientRect()
      const ratio =
        window.devicePixelRatio || 1
      const width =
        Math.max(1, Math.floor(bounds.width * ratio))
      const height =
        Math.max(1, Math.floor(bounds.height * ratio))

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }

      context.setTransform(
        ratio,
        0,
        0,
        ratio,
        0,
        0
      )
      drawEnemy(
        context,
        bounds.width,
        bounds.height,
        enemyState,
        activeEnemyAttack
      )
    }

    render()
    window.addEventListener('resize', render)

    return () => {
      window.removeEventListener('resize', render)
    }
  }, [
    activeEnemyAttack,
    enemyState,
  ])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
    />
  )
}
