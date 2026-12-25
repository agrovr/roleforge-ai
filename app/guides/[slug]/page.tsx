import Link from "next/link";
import { notFound } from "next/navigation";
import { publicMetadata } from "../../lib/publicMetadata";
import { guides } from "../data";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

async function guideFor({ params }: Props) {
  const { slug } = await params;
  return guides.find(item => item.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const { title, description, slug } = await guideFor(props);
  return publicMetadata({ title, description, alternates: { canonical: "/guides/" + slug } });
}

export default async function Guide(props: Props) {
  const guide = await guideFor(props);
  return <article>
    <Link className="guide-back" href="/guides" prefetch={false}>← All resume guides</Link>
    <h1>{guide.title}</h1>
    <p className="guide-lead">{guide.intro}</p>
    <section className="guide-example">
      <h2>Example edit</h2>
      <p>{guide.context}</p>
      <dl>
        <dt>Before</dt><dd>{guide.before}</dd>
        <dt>After</dt><dd>{guide.after}</dd>
      </dl>
      <p>{guide.why}</p>
    </section>
    {guide.steps.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
    <div className="guide-actions">
      <Link className="btn btn-brand" href="/app" prefetch={false}>Tailor my resume</Link>
      <Link className="btn btn-soft" href="/?view=site#studio" prefetch={false}>Try a sample first</Link>
    </div>
    <nav aria-label="More resume guides">
      <h2>Keep reading</h2>
      {guides.filter(item => item.slug !== guide.slug).map(item => <Link key={item.slug} href={"/guides/" + item.slug} prefetch={false}>{item.title} →</Link>)}
    </nav>
  </article>;
}
