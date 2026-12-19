o = obj("Lamp_Shade")
if need(o is not None, "Lamp_Shade is gone"):
    ms = [s.material for s in o.material_slots if s.material]
    need(len(ms) == 1, "Lamp_Shade has %d materials, not one" % len(ms))
    m = next((x for x in ms if x.name == "Glow"), None)
    if need(m is not None, "no material named Glow on Lamp_Shade") and need(m.node_tree is not None, "Glow has no nodes"):
        out = next((n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        em = None
        if need(out is not None, "Glow has no material output"):
            # Walk back from the output's Surface: the Emission shader may sit behind a mix or an add.
            seen, todo = set(), [l.from_node for l in out.inputs['Surface'].links]
            while todo:
                n = todo.pop()
                if n.name in seen:
                    continue
                seen.add(n.name)
                if n.type == 'EMISSION':
                    em = n
                    break
                todo += [l.from_node for i in n.inputs for l in i.links]
        if need(em is not None, "no Emission shader is plugged into the material's output"):
            c = em.inputs['Color'].default_value
            need(is_orange(c[0], c[1], c[2]), "the emission is not orange: %s" % [round(v, 2) for v in c[:3]])
            need(near(em.inputs['Strength'].default_value, 5.0, 0.01), "the strength is %.2f, not 5" % em.inputs['Strength'].default_value)
result = {"pass": not fails, "fails": fails}
