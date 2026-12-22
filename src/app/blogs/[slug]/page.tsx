import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { getAllBlogPosts, getBlogPostBySlug, getAllBlogSlugs } from '@/lib/blogs'
import { ShareButtons } from '@/components/ShareButtons'
import { BlogContent } from '@/components/blog-content'
import type { Metadata } from 'next'
import { JsonLd } from '@/components/JsonLd'
import { BenchRails } from '@/components/document/BenchRails'
import { absoluteUrl, blogPostingSchema, breadcrumbSchema, graph } from '@/lib/seo'
import { person, studio } from '@/data/profile'

interface BlogPostPageProps {
  params: Promise<{ slug: string }>
}

// Generate static params for all blog posts
export async function generateStaticParams() {
  const slugs = await getAllBlogSlugs()

  // For static export, we need at least one path. If no blog posts exist,
  // return a placeholder that will result in a 404
  if (slugs.length === 0) {
    return [{ slug: 'placeholder' }]
  }

  return slugs.map((slug) => ({
    slug,
  }))
}

// Generate metadata for SEO
export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params

  try {
    const post = await getBlogPostBySlug(slug)
    const canonicalUrl = absoluteUrl(`/blogs/${slug}/`)
    const description = post.description ?? post.excerpt

    return {
      // `absolute` opts out of the layout's `%s — Soumyaranjan Panda` template. Post titles
      // already run 50–66 characters; the suffix pushed every one past 74 and Google cut it
      // mid-word. The author is in the byline, the schema, and og:site_name. `keywords` is
      // gone: search engines ignore it, and it reads as stuffing to the extractors that do not.
      title: { absolute: post.seoTitle ?? post.title },
      description,
      authors: [{ name: person.name }],
      alternates: {
        canonical: canonicalUrl,
        types: { 'text/markdown': `/blogs/${post.slug}.md` },
      },
      openGraph: {
        siteName: person.name,
        locale: 'en_US',
        title: post.title,
        description,
        type: 'article',
        url: canonicalUrl,
        publishedTime: post.date,
        modifiedTime: post.updated ?? post.date,
        authors: [person.name],
        tags: post.tags,
        // Drawn per post at build time by og.png/route.tsx beside this page.
        images: [{ url: `/blogs/${slug}/og.png`, width: 1200, height: 630, alt: post.title }],
      },
      twitter: {
        card: 'summary_large_image',
        title: post.title,
        description,
        images: [`/blogs/${slug}/og.png`],
      },
    }
  } catch {
    return {
      title: 'Blog Post Not Found | Soumya Panda',
      description: 'The requested blog post could not be found.',
    }
  }
}

export default async function BlogPost({ params }: BlogPostPageProps) {
  const { slug } = await params

  try {
    const post = await getBlogPostBySlug(slug)

    const formatDate = (date: string) =>
      new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })

    // Up to three other posts, the ones sharing the most tags first and the newest among
    // equals. A post used to link only back to the list, so a reader, or a crawler, who
    // landed on one had no path to the next.
    const tags = new Set(post.tags ?? [])
    const related = (await getAllBlogPosts())
      .filter((other) => other.slug !== post.slug)
      .map((other) => ({ other, shared: (other.tags ?? []).filter((tag) => tags.has(tag)).length }))
      .sort((a, b) => b.shared - a.shared || b.other.date.localeCompare(a.other.date))
      .slice(0, 3)
      .map(({ other }) => other)
    const aboutAgents = tags.has('agents')

    return (
      <main className="bench measure-page min-h-screen bg-background pb-[var(--space-foot)]">
        <BenchRails />
        {/* Built from src/lib/seo.ts so the author and publisher resolve by @id to the one
            Person declared on the homepage, rather than restating a second, unlinked copy
            of the same entity on every post. */}
        <JsonLd
          json={graph(
            blogPostingSchema(post),
            breadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Writing', path: '/blogs/' },
              { name: post.title, path: `/blogs/${post.slug}/` },
            ]),
          )}
        />
        <div className="max-w-2xl mx-auto px-6 py-12 pb-20">
          {/* Back to blogs link */}
          <div className="mb-12">
            <Link
              href="/blogs/"
              className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors text-xs"
            >
              <ArrowLeft className="w-3 h-3 mr-2" />
              Back
            </Link>
          </div>

          {/* Article header */}
          <header className="mb-12">
            <p className="text-caption uppercase tracking-[0.16em] text-muted-foreground">
              <time dateTime={post.date}>{formatDate(post.date)}</time>
              {post.updated && (
                <>
                  <span aria-hidden> · </span>
                  Updated <time dateTime={post.updated}>{formatDate(post.updated)}</time>
                </>
              )}
              <span aria-hidden> · </span>
              <Link href="/about/" rel="author" className="transition-colors hover:text-foreground">
                {person.name}
              </Link>
            </p>
            {/* Titles were pinned at text-lg while the rest of the site now has a display
                scale; the post headline is the one place the reading view should be loud. */}
            <h1 className="mt-3 mb-6 font-display text-[length:clamp(1.875rem,1.3rem+1.9vw,2.75rem)] leading-[1.05] tracking-[-0.015em] text-foreground">
              {post.title}
            </h1>
            <p className="text-body leading-[1.55] text-muted-foreground">
              {post.excerpt}
            </p>
          </header>

          <div className="w-full h-px bg-border mb-12" />

          {/* Article content */}
          <article className="prose prose-base dark:prose-invert max-w-none">
            <BlogContent htmlContent={post.htmlContent} />
          </article>

          {/* Article footer */}
          <footer className="mt-12 pt-8 pb-12 border-t border-border">
            <div className="flex flex-col gap-6">
              {/* Share section */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p className="text-muted-foreground text-xs">
                  Enjoyed this post? Share it with others!
                </p>
                <ShareButtons title={post.title} slug={post.slug} />
              </div>

              {/* Who wrote it, and where to go from here. */}
              <p className="border-t border-border/50 pt-6 text-body leading-[1.6] text-muted-foreground">
                Written by{' '}
                <Link href="/about/" className="text-foreground underline underline-offset-4">{person.name}</Link>,{' '}
                {person.title} and founder of {studio.name}.
                {aboutAgents ? (
                  <>
                    {' '}I build AI agents and automation for teams:{' '}
                    <Link href="/hire/" className="text-foreground underline underline-offset-4">what you can hire me for</Link>.
                  </>
                ) : null}
              </p>

              {related.length > 0 && (
                <nav aria-label="More writing" className="border-t border-border/50 pt-6">
                  <h2 className="field-label tracking-[0.26em] text-muted-foreground">Keep reading</h2>
                  <ul className="mt-4 space-y-3">
                    {related.map((other) => (
                      <li key={other.slug}>
                        <Link href={`/blogs/${other.slug}/`} className="text-body text-foreground underline-offset-4 hover:underline">
                          {other.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}

              {/* Back link */}
              <div className="pt-4 border-t border-border/50">
                <Link
                  href="/blogs/"
                  className="text-primary hover:text-primary/80 transition-colors font-semibold text-xs"
                >
                  ← Read more posts
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </main>
    )
  } catch {
    notFound()
  }
}
