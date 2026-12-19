"""Measure local search/clustering on explicit unlabelled spatial experiments."""

import json  # Save actual objective/cluster results.
from pathlib import Path  # Create output folders in a fresh checkout.
from python.advanced import cluster_zombies, hill_climb  # Execute real optional lab algorithms.


def run():
    import matplotlib  # Load the plotting extension only when requested.
    matplotlib.use('Agg')  # No display server is required.
    import matplotlib.pyplot as plt  # Standalone figures are suitable for the academic report.
    points = [(18, column) for column in range(2, 19, 2)] + [(row, 18) for row in range(2, 18, 2)]  # Explicit spatial fixture, not collected gameplay or supervised training data.
    grid = [[1] * 20 for _ in range(20)]  # A simple known objective landscape for the demonstration.
    hill = hill_climb(grid, (18, 18), (2, 2), points)  # Record actual accepted local improvements.
    clusters = [{'k': k, **cluster_zombies(points, k)} for k in range(2, 6)]  # Compare the documented K=2…5 settings on the same observations.
    destination = Path('results/charts')  # Keep PNGs beside the native search plots.
    destination.mkdir(parents=True, exist_ok=True)  # Do not assume search charts were generated first.
    report = {'source': 'Explicit unlabelled spatial experiment, not gameplay or supervised training data', 'hill_climbing': hill, 'clustering': clusters}  # Provenance is explicit.
    Path('results/advanced.json').write_text(json.dumps(report, indent=2), encoding='utf-8')  # Export only computed results.
    figure, axis = plt.subplots()  # One convergence plot for the local objective.
    axis.plot(hill['history'], marker='o')  # Include the initial score and each accepted improvement.
    axis.set(xlabel='Accepted iteration', ylabel='Local objective', title='Measured hill-climbing convergence')  # Do not call this a global optimum.
    figure.tight_layout()  # Keep labels visible in the export.
    figure.savefig(destination / 'hill_climbing.png', dpi=160)  # Save a report-ready artifact.
    plt.close(figure)  # Free plot resources.
    result = clusters[1]  # K=3 is the chosen spatial visualization, not a universal best K.
    figure, axis = plt.subplots()  # A separate plot shows cluster assignments and means.
    axis.scatter([p[1] for p in points], [p[0] for p in points], c=result['labels'], cmap='Set2')  # x=column, y=row is consistent with the world conversion.
    axis.scatter([p[1] for p in result['centroids']], [p[0] for p in result['centroids']], marker='x', c='black', s=100)  # Mark actual fitted centroids.
    axis.set(xlabel='Column', ylabel='Row', title='K-Means spatial experiment · K=3')  # State that this is an unlabelled spatial experiment.
    figure.tight_layout()  # Avoid cropping axes.
    figure.savefig(destination / 'clustering.png', dpi=160)  # Export the observed assignments.
    plt.close(figure)  # No plot windows remain open.
    print('Exported actual hill-climbing and clustering measurements')  # A claim made only after execution succeeds.


if __name__ == '__main__':
    run()  # Run this optional demonstration explicitly, not during game startup.
