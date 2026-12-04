/*
 * WebMCP tools for soumyapanda.dev (https://github.com/webmachinelearning/webmcp).
 *
 * Hand-written and served as-is, so every registerTool() call below is readable without
 * running the page. The data the tools return is /webmcp-data.json, generated at build time
 * from the same records as the pages, llms.txt and the JSON-LD (scripts/generate-agent-files.ts).
 * The names and descriptions are checked against src/lib/webmcp.ts by tests/webmcp.test.ts.
 *
 * Every tool only reads the site's own public data or moves this tab to another page of
 * this site. Nothing is sent anywhere and no account is involved.
 */
(function () {
  'use strict'

  if (typeof document === 'undefined') return

  // The API lives on document.modelContext; navigator.modelContext is the deprecated alias
  // some early builds shipped. Use the alias only when the document has none.
  if (!document.modelContext && typeof navigator !== 'undefined' && navigator.modelContext) {
    try {
      document.modelContext = navigator.modelContext
    } catch {
      return
    }
  }
  if (!document.modelContext || typeof document.modelContext.registerTool !== 'function') return
  if (window.__soumyapandaWebMcp) return
  window.__soumyapandaWebMcp = true

  var SITE = 'https://soumyapanda.dev'
  var SECTIONS = ['work', 'github', 'education', 'projects', 'tools', 'writing']
  var dataPromise = null

  function data() {
    if (!dataPromise) {
      dataPromise = fetch('/webmcp-data.json', { headers: { accept: 'application/json' } }).then(function (response) {
        if (!response.ok) throw new Error('webmcp-data.json returned ' + response.status)
        return response.json()
      })
      dataPromise.catch(function () {
        dataPromise = null
      })
    }
    return dataPromise
  }

  function text(value) {
    return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }
  }

  function failure(message) {
    return { content: [{ type: 'text', text: message }], isError: true }
  }

  // A promise per the explainer, a plain value in early builds. A rejection (permission
  // denied, name taken) or a synchronous throw must not surface as an error on the page.
  function settle(register) {
    try {
      Promise.resolve(register()).catch(function () {})
    } catch {
      // Same reasoning for implementations that throw synchronously.
    }
  }

  settle(function () {
    return document.modelContext.registerTool({
      name: 'get_profile',
      title: 'Profile and résumé',
      description:
        'Get the résumé of Soumyaranjan Panda, the owner of this site: title, focus, current work, employment history, education, skills, and the public links where each claim can be checked.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: function () {
        return data().then(function (site) {
          return text(site.profile)
        })
      },
    })
  })

  settle(function () {
    return document.modelContext.registerTool({
      name: 'list_projects',
      title: 'List projects',
      description:
        'List the projects built by Soumyaranjan Panda, with live link, status, stack, and source repository or package page where public. Optional filters: status, featuredOnly.',
      inputSchema: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['live', 'in-development', 'experimental'],
            description: 'Only return projects with this status.',
          },
          featuredOnly: {
            type: 'boolean',
            description: 'Only return the projects featured on the homepage.',
          },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: function (input) {
        var status = input && typeof input.status === 'string' ? input.status : null
        var featuredOnly = Boolean(input && input.featuredOnly === true)
        return data().then(function (site) {
          return text(
            site.projects
              .filter(function (project) {
                return (!status || project.summary.status === status) && (!featuredOnly || project.summary.featured)
              })
              .map(function (project) {
                return project.summary
              }),
          )
        })
      },
    })
  })

  settle(function () {
    return document.modelContext.registerTool({
      name: 'get_project',
      title: 'Project details',
      description:
        'Get full detail for one project by id (ids come from list_projects): what it does, how it works, its stack, install command, and source and package links.',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            minLength: 1,
            description: 'The project id, as returned by list_projects, for example "god-of-debugger".',
          },
        },
        required: ['id'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: function (input) {
        var id = input && typeof input.id === 'string' ? input.id : ''
        return data().then(function (site) {
          for (var i = 0; i < site.projects.length; i++) {
            if (site.projects[i].summary.id === id) return text(site.projects[i].detail)
          }
          return failure('No project with id "' + id + '". Call list_projects for the ids.')
        })
      },
    })
  })

  settle(function () {
    return document.modelContext.registerTool({
      name: 'list_posts',
      title: 'List blog posts',
      description: 'List the blog posts written by Soumyaranjan Panda, newest first, with URL, date and excerpt. Optional: limit.',
      inputSchema: {
        type: 'object',
        properties: {
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 50,
            description: 'Return at most this many posts.',
          },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: function (input) {
        var limit = input && typeof input.limit === 'number' && input.limit > 0 ? Math.floor(input.limit) : 50
        return data().then(function (site) {
          return text(site.posts.slice(0, limit))
        })
      },
    })
  })

  settle(function () {
    return document.modelContext.registerTool({
      name: 'get_contact_info',
      title: 'Contact information',
      description:
        'Get how to reach Soumyaranjan Panda (email and public profiles), the studio he takes client work through, and where his claims can be verified.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: function () {
        return data().then(function (site) {
          return text(site.contact)
        })
      },
    })
  })

  settle(function () {
    return document.modelContext.registerTool({
      name: 'navigate_to_section',
      title: 'Go to homepage section',
      description: 'Scroll the homepage to a section (work, github, education, projects, tools, writing), opening the homepage first if needed.',
      inputSchema: {
        type: 'object',
        properties: {
          section: {
            type: 'string',
            enum: ['work', 'github', 'education', 'projects', 'tools', 'writing'],
            description: 'The homepage section to show.',
          },
        },
        required: ['section'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: function (input) {
        var section = input && typeof input.section === 'string' ? input.section : ''
        if (SECTIONS.indexOf(section) === -1) return failure('Unknown section. Use one of: ' + SECTIONS.join(', ') + '.')
        var path = window.location.pathname
        var onHome = path === '/' || path === '/hi/' || path === '/hi'
        var element = onHome ? document.getElementById(section) : null
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return text('Scrolled to #' + section + '.')
        }
        window.location.assign('/#' + section)
        return text('Opening ' + SITE + '/#' + section + '.')
      },
    })
  })

  settle(function () {
    return document.modelContext.registerTool({
      name: 'open_page',
      title: 'Open a page',
      description: 'Navigate this tab to a page on this site, such as /, /about/, /projects/, /blogs/, /developers/, /contact/, a project or a post.',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            pattern: '^/',
            description: 'A path on this site, starting with "/" and ending with "/", for example "/projects/purge/".',
          },
        },
        required: ['path'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: function (input) {
        var path = input && typeof input.path === 'string' ? input.path : ''
        return data().then(function (site) {
          if (site.pages.indexOf(path) === -1) return failure('Unknown page. Use one of: ' + site.pages.join(', ') + '.')
          window.location.assign(path)
          return text('Opening ' + SITE + path + '.')
        })
      },
    })
  })
})()
