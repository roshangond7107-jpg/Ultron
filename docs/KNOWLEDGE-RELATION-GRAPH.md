# Related-items graph

Knowledge items can be linked with typed relationships: related-to, same-topic, supports, contradicts, part-of, causes, example-of and derived-from. Symmetric relationships are canonicalized so reversing their endpoints does not create duplicate edges. Directed relationships preserve their source and target.

The knowledge store validates both endpoints, records a bounded strength and optional note, and can traverse a graph to a maximum depth of three and 100 nodes. Deleting an individual knowledge item also removes its relationship edges.

The Study Hub lets the user select two saved items, create a relationship and view a compact SVG graph with a text alternative list. Graph nodes retain their verified/inferred/unknown labels. Relationships are user-authored metadata; they do not verify the underlying claims.
