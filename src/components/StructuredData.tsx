import { ADDRESS, PHONE, EMAIL } from '@/lib/constants';

const StructuredData = () => {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AutoDealer",
    "name": "AutoNova",
    "image": "https://autonova.work/og-image.jpg",
    "@id": "https://autonova.work/#localbusines",
    "url": "https://autonova.work",
    "telephone": PHONE,
    "email": EMAIL,
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Leerer Landstraße 105",
      "addressLocality": "Aurich",
      "postalCode": "26605",
      "addressCountry": "DE"
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": 53.4682,
      "longitude": 7.4831
    },
    "openingHoursSpecification": [
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday"
        ],
        "opens": "08:00",
        "closes": "17:00"
      },
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": "Saturday",
        "opens": "09:00",
        "closes": "14:00",
        "description": "By appointment"
      }
    ],
    "sameAs": [
      "https://autonova.work"
      // Add social links here if provided (e.g. Facebook/Instagram)
    ],
    "priceRange": "$$"
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
};

export default StructuredData;
