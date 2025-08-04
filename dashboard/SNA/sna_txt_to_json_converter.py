import os
import json

# Define absolute paths based on project structure
project_root = os.path.dirname(os.path.dirname(__file__))  # Django Root
input_dir = os.path.join(project_root, "SNA")
output_dir = os.path.join(project_root, "static", "sna")
os.makedirs(output_dir, exist_ok=True)

def build_graph_from_txt(node1_file, node2_file, edge_file, group1, group2):
    nodes = {}
    links = []

    # Load nodes from first group
    with open(os.path.join(input_dir, node1_file), "r", encoding="utf-8") as f:
        for line in f:
            node = line.strip()
            if node:
                nodes[node] = {"id": node, "group": group1}

    # Load nodes from second group
    with open(os.path.join(input_dir, node2_file), "r", encoding="utf-8") as f:
        for line in f:
            node = line.strip()
            if node:
                nodes[node] = {"id": node, "group": group2}

    # Load edges (only keep links where both nodes exist)
    with open(os.path.join(input_dir, edge_file), "r", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split()
            if len(parts) == 2:
                src, tgt = parts
                if src in nodes and tgt in nodes:
                    links.append({"source": src, "target": tgt})
                else:
                    print(f" Skipped invalid link: {src} -> {tgt}")

    return {"nodes": list(nodes.values()), "links": links}

# Define the network structure
networks = {
    "grant_person.json": (
        "grant_nodes.txt",
        "person_nodes_for_bipartite.txt",
        "grant_person_ties.txt",
        "grant", "person"
    ),
    "person_institution.json": (
        "person_nodes_bipartite_institution.txt",
        "institution_nodes.txt",
        "person_institution_ties.txt",
        "person", "institution"
    ),
    "grant_discipline.json": (
        "grant_nodes_bipartite_discipline.txt",
        "discipline_nodes.txt",
        "grant_discipline_ties.txt",
        "grant", "discipline"
    ),
}

# Build and save each JSON
for filename, (n1, n2, ties, g1, g2) in networks.items():
    graph = build_graph_from_txt(n1, n2, ties, g1, g2)
    output_path = os.path.join(output_dir, filename)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(graph, f, indent=2)
    print(f" Saved: {filename} with {len(graph['nodes'])} nodes and {len(graph['links'])} links")

print(" All valid .txt files have been converted and saved under static/sna/")
