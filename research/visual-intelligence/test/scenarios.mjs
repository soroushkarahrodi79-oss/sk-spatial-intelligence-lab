export const polygon = (minX, minY, maxX, maxY) => ({
  type: "Polygon",
  coordinates: [[[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY], [minX, minY]]],
});

export const extent = [-200, -200, 200, 200];

export const syntheticScenarios = {
  openSpace: [],
  straightStreet: [polygon(-150, 6, 150, 30), polygon(-150, -30, 150, -6)],
  intersection: [
    polygon(-100, 6, -6, 100), polygon(6, 6, 100, 100),
    polygon(-100, -100, -6, -6), polygon(6, -100, 100, -6),
  ],
  deadEnd: [
    polygon(-50, 5, 25, 10), polygon(-50, -10, 25, -5), polygon(25, -5, 30, 5),
  ],
  plaza: [
    polygon(-35, 25, -25, 45), polygon(25, 25, 35, 45),
    polygon(-35, -45, -25, -25), polygon(25, -45, 35, -25),
  ],
  nearFacade: [polygon(2, -20, 10, 20)],
};
