import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'

const eslint = new ESLint({ cwd: fileURLToPath(new URL('../../', import.meta.url)) })
const jsonReader = 'src/modules/nodiaCv/components/CvOfferJsonInput/useCvOfferJson.ts'

async function decodingViolations(code, filePath = jsonReader) {
  const [result] = await eslint.lintText(code, { filePath })
  return result.messages.filter(message => message.ruleId === 'no-restricted-syntax')
}

test('disallows lossy text reads in the CV attachment reader', async () => {
  for (const access of ['.text()', "['text']()"]) {
    const diagnostics = await decodingViolations(`await new Blob()${access}`)
    assert.equal(diagnostics.length, 1)
    assert.equal(diagnostics[0].severity, 2)
  }
})

test('allows strict UTF-8 decoding and scopes the restriction to CV JSON attachments', async () => {
  const strictDecoding = "new TextDecoder('utf-8', { fatal: true }).decode(await new Blob().arrayBuffer())"
  assert.deepEqual(await decodingViolations(strictDecoding), [])
  assert.deepEqual(await decodingViolations('await new Blob().text()', 'src/test/example.test.ts'), [])
})
