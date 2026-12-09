import type { SectionType } from '@/types/content';

import { CallToAction } from './CallToAction';
import { Collection } from './Collection';
import { ColumnLists } from './ColumnLists';
import { ContactForm } from './ContactForm';
import { Document } from './Document';
import { Donation } from './Donation';
import { FamilyBar } from './FamilyBar';
import { Faq } from './Faq';
import { FeatureGrid } from './FeatureGrid';
import { Gallery } from './Gallery';
import { Hero } from './Hero';
import { LinkList } from './LinkList';
import { MissionRows } from './MissionRows';
import { PhotoGrid } from './PhotoGrid';
import { Podcast } from './Podcast';
import { ProductionStory } from './ProductionStory';
import { Roles } from './Roles';
import { SdgGrid } from './SdgGrid';
import { Slider } from './Slider';
import { SocialProfile } from './SocialProfile';
import { SplitRows } from './SplitRows';
import { Steps } from './Steps';
import { StoryList } from './StoryList';
import { Subscription } from './Subscription';
import { Team } from './Team';
import { TextBlock } from './TextBlock';
import { Timeline } from './Timeline';
import type { SectionComponent } from './types';
import { ValueList } from './ValueList';
import { Video } from './Video';

/**
 * Maps every section `type` to its component. The mapped type makes this exhaustive: adding a
 * type to `sectionSchema` without registering a component here is a compile error.
 */
export const SECTION_REGISTRY: { readonly [K in SectionType]: SectionComponent<K> } = {
  hero: Hero,
  productionStory: ProductionStory,
  textBlock: TextBlock,
  featureGrid: FeatureGrid,
  callToAction: CallToAction,
  donation: Donation,
  gallery: Gallery,
  faq: Faq,
  socialProfile: SocialProfile,
  video: Video,
  timeline: Timeline,
  valueList: ValueList,
  slider: Slider,
  steps: Steps,
  storyList: StoryList,
  roles: Roles,
  sdgGrid: SdgGrid,
  columnLists: ColumnLists,
  photoGrid: PhotoGrid,
  subscription: Subscription,
  linkList: LinkList,
  familyBar: FamilyBar,
  missionRows: MissionRows,
  team: Team,
  splitRows: SplitRows,
  contactForm: ContactForm,
  document: Document,
  collection: Collection,
  podcast: Podcast,
};
