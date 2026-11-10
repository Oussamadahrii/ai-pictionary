/**
 * Petits indices pour les mots que le modèle confond le plus (voir ml/reports/most_confused.png
 * et la précision par classe dans ml/notebooks/02_training.ipynb).
 */
const HINTS: Readonly<Record<string, string>> = {
  moon: 'Fais un croissant bien courbé, et ajoute des étoiles autour\u00A0!',
  banana: 'Dessine-la un peu épaisse, avec une petite tige au bout.',
  hat: 'Dessine un grand bord tout plat, et le dessus bien rond.',
  mushroom: 'Un gros chapeau arrondi sur un pied tout droit.',
  elephant: "N'oublie pas sa longue trompe et ses grandes oreilles\u00A0!",
  sun: 'Un rond au milieu, et plein de petits rayons tout autour.',
  spider: 'Un petit corps et huit longues pattes pliées.',
  castle: 'Des tours avec des créneaux en haut des murs.',
  crown: 'Trois pointes en haut, comme des triangles.',
  cat: 'Deux oreilles pointues et de longues moustaches.',
  flower: 'Des pétales tout ronds autour du cœur, et une tige.',
  carrot: 'Un long triangle, avec des feuilles en haut.',
  umbrella: 'Un demi-rond pour le dessus et un manche en forme de J.',
};

export function hintFor(id: string): string | undefined {
  return HINTS[id];
}
