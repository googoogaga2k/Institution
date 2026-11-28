import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = fileURLToPath(new URL('../', import.meta.url))
const src = path.join(root, 'src')
const charts = path.join(src, 'components/charts')
const forbidden =
  /^(?:echarts(?:-for-react)?|zrender|recharts|chart\.js|react-chartjs-2|highcharts|apexcharts|react-apexcharts|d3(?:-[\w-]+)?|@ant-design\/plots)(?:\/|$)/
const icons = new Set(['src/components/price-change.tsx', 'src/components/motion/tooltip/positioner.tsx'])
const violations = []
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
  if (forbidden.test(name)) violations.push('package.json 中存在其他绘图库 ' + name)
}
function check(file) {
  const name = path.relative(root, file)
  const inside = file.startsWith(charts + path.sep)
  const tree = ts.createSourceFile(
    name,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const geometry = new Set(['path', 'polyline', 'polygon', 'line', 'rect', 'circle', 'ellipse'])
  function visit(node) {
    let reason
    if (ts.isStringLiteralLike(node)) {
      const parent = node.parent
      if (
        ((ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) &&
          parent.moduleSpecifier === node) ||
        (ts.isCallExpression(parent) &&
          (parent.expression.kind === ts.SyntaxKind.ImportKeyword ||
            parent.expression.getText(tree) === 'require'))
      ) {
        const id = node.text
        const dest = id.startsWith('@/')
          ? path.resolve(src, id.slice(2))
          : path.resolve(path.dirname(file), id)
        if (forbidden.test(id)) reason = '图表引擎只允许 Lightweight Charts'
        if (!inside && (/^lightweight-charts(?:\/|$)/.test(id) || dest.startsWith(charts + path.sep)))
          reason = '从 @/components/charts 使用公共图表入口'
      }
    }
    if (!inside && (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))) {
      const tag = node.tagName.getText(tree)
      const boundShape =
        geometry.has(tag) &&
        node.attributes.properties.some(
          (attribute) =>
            ts.isJsxAttribute(attribute) &&
            ['d', 'points', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'width', 'height'].includes(
              attribute.name.getText(tree),
            ) &&
            attribute.initializer &&
            ts.isJsxExpression(attribute.initializer) &&
            attribute.initializer.expression &&
            !ts.isNumericLiteral(attribute.initializer.expression) &&
            !ts.isStringLiteralLike(attribute.initializer.expression),
        )
      if (tag === 'canvas' || (boundShape && !icons.has(name))) reason = '业务数据绘图请使用公共组件'
    }
    if (!inside && ts.isNewExpression(node) && node.expression.getText(tree) === 'Path2D')
      reason = '图形绘制应位于公共图表目录'
    if (
      !inside &&
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'getContext' &&
      node.arguments[0]?.getText(tree).match(/['"](?:2d|webgl2?)['"]/)
    )
      reason = '画布渲染应位于公共图表目录'
    if (reason)
      violations.push(
        name + ':' + (tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1) + ' ' + reason,
      )
    ts.forEachChild(node, visit)
  }
  visit(tree)
}
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(file)
    else if (/\.[jt]sx?$/.test(file)) check(file)
  }
}
walk(src)
if (violations.length) {
  console.error(violations.join('\n'))
  process.exitCode = 1
}
