declare module "bezier-js" {
    type Point = import("../../common/src/domain").Point

    export class Bezier {
        static quadraticFromPoints(from: Point, middle: Point, to: Point): Bezier
        derivative(t: number): Point
        getLUT(): Point[]
    }
}
