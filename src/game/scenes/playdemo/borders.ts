import bordersText from '../../../bounding_boxes/borders.txt?raw';
import roomTriggerText from '../../../bounding_boxes/room.txt?raw';
import classEntryText from '../../../bounding_boxes/class_entry.txt?raw';
import house1BordersText from '../../../bounding_boxes/house_1.txt?raw';
import spaceEntresText from '../../../bounding_boxes/space_entres.txt?raw';
import bedZoneText from '/src/bounding_boxes/snapchat_trigger.txt?raw';
import bedButtonText from '/src/bounding_boxes/bed_button.txt?raw';
import classFlowerText from '/src/bounding_boxes/class_flower.txt?raw';
import catPettingText from '../../../bounding_boxes/cat_petting.txt?raw';
import meowText from '../../../bounding_boxes/meow_bounding.txt?raw';
import npcStreetText from '../../../bounding_boxes/npc_street.txt?raw';
import npcPathText from '../../../bounding_boxes/cesta_pro_noc.txt?raw';
import rampaText from '../../../bounding_boxes/rampa.txt?raw';

import treeEntryText from '/src/bounding_boxes/tree_entry.txt?raw';
import treeIndoorText from '/src/bounding_boxes/tree_indoor.txt?raw';
import treeExitText from '/src/bounding_boxes/tree_exit.txt?raw';
// NB: the file is called pan_spawn.txt
import penSpawnText from '/src/bounding_boxes/pan_spawn.txt?raw';
import treeSpawnText from '/src/bounding_boxes/tree_spawn.txt?raw';
import treeTalkText from '/src/bounding_boxes/tree_rozhovortrigger.txt?raw';
import penEntryText from '/src/bounding_boxes/pen_entry.txt?raw';
import penIndoorText from '/src/bounding_boxes/pen_indoor.txt?raw';
import penExitText from '/src/bounding_boxes/pen_exit.txt?raw';
import mazeEntryText from '/src/bounding_boxes/maze_entry.txt?raw';
import mazeIndoorText from '/src/bounding_boxes/maze_indoor.txt?raw';
import mazeExitText from '/src/bounding_boxes/maze_exit.txt?raw';
import mazeNewTargetText from '/src/bounding_boxes/maze_newtarget.txt?raw';
// NB: the file really is called maze_spawn.txtt (double t)
import mazeSpawnText from '/src/bounding_boxes/maze_spawn.txtt?raw';
import classIndoorText from '/src/bounding_boxes/class_indoor.txt?raw';
import classExitText from '/src/bounding_boxes/exit_classarea.txt?raw';
import spawnText from '/src/bounding_boxes/spawn.txt?raw';

export interface BorderBox
{
    x: number;
    y: number;
    width: number;
    height: number;
}

export function parseBorders (text: string): BorderBox[]
{
    return text
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(line => {
            const [x, y, width, height] = line.split(',').map(Number);
            return { x, y, width, height };
        });
}

export interface SceneBorders
{
    main: BorderBox[];
    roomTrigger: BorderBox;
    classEntry: BorderBox;
    classIndoor: BorderBox[];
    classExit: BorderBox[];
    treeEntry: BorderBox;
    treeIndoor: BorderBox[];
    treeExit: BorderBox[];
    // Standing here in the tree house shows the "Konverzovat s mamkou Elišky" button.
    treeTalk: BorderBox[];
    // Where the player appears after leaving the tree house.
    treeSpawn: BorderBox;
    // Where the player appears after leaving the pen.
    penSpawn: BorderBox;
    // Every line of pen_entry.txt is an entry area; the pen can be entered from any of them.
    penEntries: BorderBox[];
    penIndoor: BorderBox[];
    penExit: BorderBox[];
    mazeEntry: BorderBox;
    mazeIndoor: BorderBox[];
    mazeExit: BorderBox[];
    // Walking into this area starts the dialog with the uncle.
    mazeNewTarget: BorderBox;
    // Where the player appears after leaving the maze.
    mazeSpawn: BorderBox;
    spawn?: BorderBox;
    house1: BorderBox[];
    spaceEntres: BorderBox[];
    catPetting: BorderBox[];
    classFlower: BorderBox[];
    bedZones: BorderBox[];
    bedArea?: BorderBox;
    meowArea?: BorderBox;
    npcStreet: BorderBox[];
    npcPath: BorderBox[];
    rampa: BorderBox[];
}

export function loadSceneBorders (): SceneBorders
{
    return {
        main: parseBorders(bordersText),
        roomTrigger: parseBorders(roomTriggerText)[0],
        classEntry: parseBorders(classEntryText)[0],
        classIndoor: parseBorders(classIndoorText),
        classExit: parseBorders(classExitText),
        treeEntry: parseBorders(treeEntryText)[0],
        treeIndoor: parseBorders(treeIndoorText),
        treeExit: parseBorders(treeExitText),
        treeTalk: parseBorders(treeTalkText),
        treeSpawn: parseBorders(treeSpawnText)[0],
        penSpawn: parseBorders(penSpawnText)[0],
        penEntries: parseBorders(penEntryText),
        penIndoor: parseBorders(penIndoorText),
        penExit: parseBorders(penExitText),
        mazeEntry: parseBorders(mazeEntryText)[0],
        mazeIndoor: parseBorders(mazeIndoorText),
        mazeExit: parseBorders(mazeExitText),
        mazeNewTarget: parseBorders(mazeNewTargetText)[0],
        mazeSpawn: parseBorders(mazeSpawnText)[0],
        spawn: parseBorders(spawnText)[0],
        house1: parseBorders(house1BordersText),
        spaceEntres: parseBorders(spaceEntresText),
        catPetting: parseBorders(catPettingText),
        classFlower: parseBorders(classFlowerText),
        bedZones: parseBorders(bedZoneText),
        bedArea: parseBorders(bedButtonText)[0],
        meowArea: parseBorders(meowText)[0],
        npcStreet: parseBorders(npcStreetText),
        npcPath: parseBorders(npcPathText),
        rampa: parseBorders(rampaText)
    };
}
