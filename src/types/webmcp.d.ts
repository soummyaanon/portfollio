/**
 * WebMCP (https://github.com/webmachinelearning/webmcp): in-page tools a browser agent can
 * call. Not in lib.dom yet, so declared here. Everything is optional because the API only
 * exists in browsers that ship it; callers must feature-detect.
 *
 * Shape per the explainer: `document.modelContext.registerTool(tool, { signal })` returns a
 * promise and the tool is unregistered by aborting the signal. Early implementations hung it
 * off `navigator` and offered `unregisterTool(name)` instead, so both are typed.
 */

export interface WebMcpToolResult {
  readonly content: readonly { readonly type: 'text'; readonly text: string }[]
  readonly isError?: boolean
}

export interface WebMcpTool {
  readonly name: string
  readonly title?: string
  readonly description: string
  readonly inputSchema: Record<string, unknown>
  readonly annotations?: { readonly readOnlyHint?: boolean }
  execute(input: Record<string, unknown>, options?: { readonly signal?: AbortSignal }): Promise<WebMcpToolResult> | WebMcpToolResult
}

export interface ModelContext {
  registerTool(tool: WebMcpTool, options?: { readonly signal?: AbortSignal }): Promise<unknown> | unknown
  unregisterTool?(name: string): void
}

declare global {
  interface Document {
    readonly modelContext?: ModelContext
  }
  interface Navigator {
    readonly modelContext?: ModelContext
  }
}
