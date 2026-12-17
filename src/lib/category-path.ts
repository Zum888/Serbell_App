export type CategoryNode = { id: string; name: string; children?: CategoryNode[] };

export function pathOf(nodes: CategoryNode[], id: string): CategoryNode[] {
  for (const node of nodes) {
    if (node.id === id) return [node];
    const inner = pathOf(node.children ?? [], id);
    if (inner.length) return [node, ...inner];
  }
  return [];
}

export function categoryPath(tree: CategoryNode[], id: string) {
  return pathOf(tree, id).map((node) => node.name);
}
