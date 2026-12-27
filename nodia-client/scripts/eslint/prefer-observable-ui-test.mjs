const testModifiers = new Set(['concurrent', 'each', 'fails', 'only', 'sequential', 'skip', 'skipIf', 'runIf'])
const styleReads = new Set(['getComputedStyle', 'toHaveStyle', 'toHaveClass', 'compareDocumentPosition'])
const domQueries = new Set(['querySelectorAll', 'getAllByRole', 'queryAllByRole', 'getElementsByClassName'])
const behaviorSignals = new Set([
  'act', 'rerender', 'invalidateQueries', 'refetch', 'advanceTimersByTime', 'advanceTimersByTimeAsync',
  'click', 'dblClick', 'tab', 'keyboard', 'type', 'paste', 'hover', 'unhover', 'clear',
  'selectOptions', 'upload', 'change', 'submit', 'focus', 'blur', 'dispatchEvent',
  'toHaveFocus', 'toBeEnabled', 'toBeDisabled', 'toBeChecked',
  'toHaveBeenCalled', 'toHaveBeenCalledTimes', 'toHaveBeenCalledWith', 'toHaveBeenLastCalledWith',
  'toHaveBeenCalledExactlyOnceWith',
])

function callName(callee) {
  if (callee.type === 'Identifier') return callee.name
  if (callee.type === 'MemberExpression' && !callee.computed) return callee.property.name
}

function testRoot(callee) {
  if (callee.type === 'Identifier') return callee.name
  if (callee.type === 'CallExpression') return testRoot(callee.callee)
  if (callee.type === 'MemberExpression' && testModifiers.has(callName(callee))) {
    return testRoot(callee.object)
  }
}

export default {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      staticOnly: 'Posible prueba de estilo o markup estático. Comprueba una interacción, transición o contrato observable.',
    },
  },
  create(context) {
    const testNames = new Set()
    const cases = []
    return {
      ImportDeclaration(node) {
        if (node.source.value !== 'vitest') return
        for (const binding of node.specifiers) {
          if (binding.type === 'ImportSpecifier' && ['it', 'test'].includes(binding.imported.name)) {
            testNames.add(binding.local.name)
          }
        }
      },
      CallExpression(node) {
        const callback = node.arguments[1]
        if (testNames.has(testRoot(node.callee)) &&
            ['ArrowFunctionExpression', 'FunctionExpression'].includes(callback?.type)) {
          cases.push({ node, style: false, query: false, count: false, behavior: false })
          return
        }

        const current = cases.at(-1)
        if (!current) return
        const name = callName(node.callee)
        current.style ||= styleReads.has(name)
        current.query ||= domQueries.has(name)
        current.count ||= name === 'toHaveLength'
        current.behavior ||= behaviorSignals.has(name)
      },
      'CallExpression:exit'(node) {
        const current = cases.at(-1)
        if (current?.node !== node) return
        cases.pop()
        if (!current.behavior && (current.style || (current.query && current.count))) {
          context.report({ node, messageId: 'staticOnly' })
        }
      },
    }
  },
}
