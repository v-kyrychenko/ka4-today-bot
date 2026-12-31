export function hasUniqueExercisePositions(exercises: readonly {position: number}[]): boolean {
    return new Set(exercises.map((exercise) => exercise.position)).size === exercises.length;
}
