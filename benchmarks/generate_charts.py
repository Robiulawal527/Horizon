"""Plot existing measured CSV rows; this module never invents experiment values."""

from pathlib import Path  # Save charts to an explicit output directory.
import matplotlib  # A headless backend works without a GUI session.
matplotlib.use('Agg')  # Select before importing pyplot.
import matplotlib.pyplot as plt  # Matplotlib generates standalone exportable PNG artifacts.
import pandas as pd  # Group measured rows by method and map size.


def generate(csv_path='results/search.csv', output_dir='results/charts'):
    data = pd.read_csv(csv_path)  # Read actual exported measurements only.
    required = {'algorithm', 'problem', 'rep', 'size', 'execution_time', 'nodes_expanded', 'path_length', 'path_cost', 'peak_memory', 'success'}  # Expected native result schema.
    if data.empty or not required <= set(data.columns):  # An empty/malformed CSV cannot produce meaningful comparison figures.
        raise ValueError('Expected nonempty measured search CSV with native benchmark columns')  # Fail clearly instead of drawing fake bars.
    destination = Path(output_dir)  # Charts can be regenerated independently from the experiment.
    destination.mkdir(parents=True, exist_ok=True)  # Standalone use works on a fresh checkout.
    units = {'execution_time': 'Execution time (seconds)', 'nodes_expanded': 'Nodes expanded', 'path_length': 'Path length (moves)', 'path_cost': 'Weighted entry cost', 'peak_memory': 'Peak traced Python allocation (bytes)', 'success': 'Success fraction'}  # State the metric and unit accurately.
    problem_count = data.problem.nunique()  # Derive the title from real inputs, not hard-coded run counts.
    repeat_count = data.rep.nunique()  # Timing repeats are not independent map instances.
    for metric, label in units.items():  # Produce one readable comparison figure per metric.
        values = data[data.success == 1] if metric in ('path_length', 'path_cost') else data  # Failure cost zero must not look like a better solution.
        means = values.groupby('algorithm')[metric].mean()  # Descriptive mean, not a significance claim.
        figure, axis = plt.subplots(figsize=(7, 4))  # A modest standalone figure fits reports.
        means.plot.bar(ax=axis, color='#66a65c')  # Plot only actual aggregate values.
        axis.set_ylabel(label)  # Label units rather than leaving raw internal identifiers.
        axis.set_title(f'Measured native search · {problem_count} problems × {repeat_count} repeats')  # Disclose the experiment scope.
        figure.tight_layout()  # Prevent title/axis clipping in the PNG.
        figure.savefig(destination / f'{metric}.png', dpi=160)  # Save an exportable scientific figure.
        plt.close(figure)  # Release memory before the next figure.
    figure, axis = plt.subplots(figsize=(7, 4))  # Map-size scaling is a different comparison.
    data.groupby(['size', 'algorithm']).execution_time.mean().unstack().plot(ax=axis, marker='o')  # One curve per method.
    axis.set_xlabel('Grid side length (cells)')  # 20 means a 20×20 map.
    axis.set_ylabel('Mean execution time (seconds)')  # These are native, uninstrumented timing measurements.
    figure.tight_layout()  # Fit legend and labels.
    figure.savefig(destination / 'scalability.png', dpi=160)  # Save the size-scaling evidence.
    plt.close(figure)  # No interactive rendering is required.


if __name__ == '__main__':
    generate()  # Use the default measured native CSV, without running or fabricating new experiments.
