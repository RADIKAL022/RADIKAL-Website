import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { Heading } from '@/components/ui/Heading';
import { Section } from '@/components/ui/Section';
import type { Site } from '@/types/content';

/** The 404 page body: shared by the real page and the CMS live preview of Site settings. */
export function NotFoundView({ site }: { site: Site }) {
  const { notFound } = site;
  return (
    <Section tone="moss" spacing="large" labelledBy="not-found-heading">
      <Container className="flex flex-col items-start gap-6">
        <Heading level={1} id="not-found-heading">
          {notFound.heading}
        </Heading>
        <p className="max-w-prose text-lead">{notFound.body}</p>
        <Button link={notFound.button} tone="moss" />
      </Container>
    </Section>
  );
}
