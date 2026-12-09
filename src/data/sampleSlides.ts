export interface SampleSlide {
  id: string;
  title: string;
  stain: string;
  magnification: string;
  description: string;
  src: string;
}

export const SAMPLE_SLIDES: SampleSlide[] = [
  {
    id: 'normal-field',
    title: 'Peripheral Field · Neutrophils & Lymphocyte',
    stain: 'Wright-Giemsa',
    magnification: '1000x Oil',
    description:
      'Balanced peripheral blood field containing biconcave erythrocytes, two multilobed neutrophils, one lymphocyte, and scattered platelets.',
    src: '/src/assets/images/smear_normal_field_1796777457794.jpg',
  },
  {
    id: 'wbc-differential',
    title: 'Leukocyte Differential · Eosinophil & Monocyte',
    stain: 'Giemsa',
    magnification: '1000x Oil',
    description:
      'Differential field highlighting a bilobed eosinophil with orange granules, a kidney-nucleus monocyte, a segmented neutrophil, and platelets.',
    src: '/src/assets/images/smear_wbc_differential_1796777458794.jpg',
  },
  {
    id: 'platelet-rich',
    title: 'Thrombocyte Field · Basophil & Platelet Clusters',
    stain: 'Wright Stain',
    magnification: '1000x Oil',
    description:
      'High-magnification smear featuring clustered and isolated purple platelets alongside a granule-dense basophil and lymphocyte.',
    src: '/src/assets/images/smear_platelet_rich_1796777458871.jpg',
  },
];
