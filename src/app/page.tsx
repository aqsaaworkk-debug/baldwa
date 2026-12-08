import Intro from '@/components/Intro';
import Header from '@/components/Header';
import Journey from '@/components/Journey';
import PaperStory from '@/components/PaperStory';
import WalkStory from '@/components/WalkStory';
import VillaPlan from '@/components/VillaPlan';
import Process from '@/components/Process';
import FounderPreview from '@/components/FounderPreview';
import Why from '@/components/Why';
import Philosophy from '@/components/Philosophy';
import RealWork from '@/components/RealWork';
import { ORG_LD } from '@/data/site';
import Contact from '@/components/Contact';
import Footer from '@/components/Footer';
import ScrollReveal from '@/components/ScrollReveal';
import PageTone from '@/components/PageTone';
import ProjectImagesProvider from '@/components/ProjectImages';

export default function Home() {
  return (
    <ProjectImagesProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_LD) }} />
      <Intro />
      <Header />
      <main>
        <Journey />
        <PaperStory />
        <WalkStory />
        <VillaPlan />
        <Process />
        <FounderPreview />
        <RealWork />
        <Why />
        <Philosophy />
        <Contact />
      </main>
      <Footer />
      <ScrollReveal />
      <PageTone />
    </ProjectImagesProvider>
  );
}
