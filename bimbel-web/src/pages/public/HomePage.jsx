import HeroSection from "../../components/public/HeroSection";
import FeatureSection from "../../components/public/FeatureSection";
import HowItWorksSection from "../../components/public/HowItWorksSection";
import PackageSection from "../../components/public/PackageSection";
import ActivitySection from "../../components/public/ActivitySection";
import ArticleSection from "../../components/public/ArticleSection";
import TestimonialSection from "../../components/public/TestimonialSection";
import BannerSection from "../../components/public/BannerSection";
import FaqSection from "../../components/public/FaqSection";
import CallToActionSection from "../../components/public/CallToActionSection";

export default function HomePage() {
  return (
    <>
    <HeroSection />
    <FeatureSection />
    <HowItWorksSection />
    <PackageSection />
    <BannerSection />
    <ActivitySection />
    <ArticleSection />
    <TestimonialSection />
    <FaqSection />
    <CallToActionSection />
    </>
  );
}