type NodeType = "word" | "comma" | "space" | "operator" | "function" | "parens";

interface ValueNode {
  type: NodeType;
  /**
   * The text of the node, or the name of the function with its opening paren.
   */
  text: string;
  children: ValueNode[];
}

/**
 * How tightly a math expression binds. Parens are redundant only when their
 * content binds at least as tightly as the operators next to them.
 */
const Precedence = Object.freeze({ Sum: 1, Product: 2, Primary: 3 });
type Precedence = (typeof Precedence)[keyof typeof Precedence];

const MATH_FUNCTIONS = new Set([
  "calc(",
  "min(",
  "max(",
  "clamp(",
  "round(",
  "sign(",
  "abs(",
  "pow(",
  "log(",
  "exp(",
  "sqrt(",
  "tan(",
  "atan2(",
]);

const TOKEN_PATTERN =
  /\s+|"[^"]*"|'[^']*'|,|[*/]|[-\w%#.@$]*\(|\)|[^\s,()*/"']+/g;

function createNode(type: NodeType, text: string): ValueNode {
  return { type, text, children: [] };
}

function getNodeType(token: string): NodeType {
  if (/^\s/.test(token)) return "space";
  if (token === ",") return "comma";
  if (token === "(") return "parens";
  if (token.endsWith("(")) return "function";
  if (/^[-+*/]$/.test(token)) return "operator";
  return "word";
}

function parse(value: string) {
  const root = createNode("function", "");
  const stack = [root];
  for (const token of value.match(TOKEN_PATTERN) ?? []) {
    const parent = stack.at(-1);
    if (!parent) {
      throw new Error(`Unbalanced parens in "${value}".`);
    }
    if (token === ")") {
      stack.pop();
      continue;
    }
    const node = createNode(getNodeType(token), token);
    parent.children.push(node);
    if (node.type === "function" || node.type === "parens") {
      stack.push(node);
    }
  }
  if (stack.length !== 1) {
    throw new Error(`Unbalanced parens in "${value}".`);
  }
  return root;
}

function getOperatorPrecedence(node: ValueNode | undefined) {
  if (node?.type !== "operator") return;
  if (node.text === "*" || node.text === "/") return Precedence.Product;
  return Precedence.Sum;
}

/**
 * Returns the precedence of an expression, or undefined when it isn't a single
 * math expression, such as a list or a style query.
 */
function getPrecedence(nodes: ValueNode[]): Precedence | undefined {
  let precedence: Precedence = Precedence.Primary;
  let expectsOperand = true;
  for (const node of nodes) {
    if (node.type === "space") continue;
    if (node.type === "comma") return;
    const operatorPrecedence = getOperatorPrecedence(node);
    if (!operatorPrecedence) {
      if (!expectsOperand) return;
      expectsOperand = false;
      continue;
    }
    if (expectsOperand) return;
    expectsOperand = true;
    if (operatorPrecedence < precedence) {
      precedence = operatorPrecedence;
    }
  }
  if (expectsOperand) return;
  return precedence;
}

/**
 * Returns the precedence that an expression needs to replace the node at
 * `index` without parens.
 */
function getRequiredPrecedence(
  siblings: ValueNode[],
  index: number,
): Precedence {
  const isToken = (node: ValueNode) => node.type !== "space";
  const previous = siblings.slice(0, index).findLast(isToken);
  const next = siblings.slice(index + 1).find(isToken);
  // The right side of a subtraction or division binds one level tighter,
  // because these operators aren't associative.
  if (previous?.text === "/") return Precedence.Primary;
  if (getOperatorPrecedence(previous) === Precedence.Product) {
    return Precedence.Product;
  }
  if (getOperatorPrecedence(next) === Precedence.Product) {
    return Precedence.Product;
  }
  if (previous?.text === "-") return Precedence.Product;
  return Precedence.Sum;
}

/**
 * Returns the children without the parens that don't change the math. The text
 * of a `var()` fallback replaces the `var()` itself, so its parens stay unless
 * their content is a single operand.
 */
function removeRedundantParens(parent: ValueNode, isMath: boolean) {
  const children: ValueNode[] = [];
  for (const [index, node] of parent.children.entries()) {
    const isMathNode =
      node.type === "parens"
        ? isMath
        : MATH_FUNCTIONS.has(node.text) || (isMath && node.text === "var(");
    const nextNode = {
      ...node,
      children: removeRedundantParens(node, isMathNode),
    };
    const precedence =
      isMath && node.type === "parens"
        ? getPrecedence(nextNode.children)
        : undefined;
    const requiredPrecedence =
      parent.text === "var("
        ? Precedence.Primary
        : getRequiredPrecedence(parent.children, index);
    if (precedence && precedence >= requiredPrecedence) {
      children.push(...nextNode.children);
      continue;
    }
    children.push(nextNode);
  }
  return children;
}

function isTightNode(node: ValueNode | undefined) {
  if (!node) return true;
  if (node.type === "comma") return true;
  return getOperatorPrecedence(node) === Precedence.Product;
}

function render(nodes: ValueNode[]): string {
  return nodes
    .map((node, index) => {
      if (node.type === "function" || node.type === "parens") {
        return `${node.text}${render(node.children)})`;
      }
      if (node.type !== "space") return node.text;
      const previous = nodes[index - 1];
      const next = nodes[index + 1];
      // An empty `var()` fallback keeps its space, because some CSS tools drop
      // the comma without it.
      if (previous?.type === "comma" && !next) return " ";
      // Tailwind only finds its own functions, such as `--value()`, at the
      // start of a word, and it doesn't split words at `*`.
      if (next?.text.startsWith("--") && next.type === "function") return " ";
      if (isTightNode(previous)) return "";
      if (isTightNode(next)) return "";
      return " ";
    })
    .join("");
}

/**
 * Removes the whitespace and the parens that don't change a custom property
 * value. Browsers keep the text of these values, and parse it again on each
 * element for each property that reads it, so fewer tokens make every style
 * recalculation faster.
 */
export function minifyValue(value: string) {
  const root = parse(value);
  return render(removeRedundantParens(root, false));
}
