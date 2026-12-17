import Phaser from 'phaser';

const PLAYER_SPEED = 220;
const FIRE_COOLDOWN = 280; // ms
const BULLET_SPEED = 520;
const ZOMBIE_SPEED = 70;
const PLAYER_MAX_HP = 5;

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private zombies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
  private keys!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private hud!: Phaser.GameObjects.Text;
  private wave = 0;
  private hp = PLAYER_MAX_HP;
  private lastShot = 0;
  private lastHit = 0;
  private over = false;

  constructor() {
    super('Game');
  }

  create() {
    this.wave = 0;
    this.hp = PLAYER_MAX_HP;
    this.over = false;
    this.makeTextures();

    this.player = this.physics.add.sprite(480, 320, 'human').setCollideWorldBounds(true);
    this.zombies = this.physics.add.group();
    this.bullets = this.physics.add.group();

    this.keys = this.input.keyboard!.addKeys('W,A,S,D') as typeof this.keys;
    this.hud = this.add.text(12, 10, '', { fontSize: '18px', color: '#fff' }).setDepth(10);

    this.physics.add.overlap(this.bullets, this.zombies, (b, z) => {
      b.destroy();
      const zombie = z as Phaser.Physics.Arcade.Sprite;
      const hp = (zombie.getData('hp') as number) - 1;
      if (hp <= 0) zombie.destroy();
      else zombie.setData('hp', hp);
    });
    this.physics.add.overlap(this.player, this.zombies, () => this.onTagged());

    this.startWave();
  }

  private makeTextures() {
    if (this.textures.exists('human')) return;
    const g = this.add.graphics();
    const make = (key: string, color: number, r: number) => {
      g.clear().fillStyle(color).fillCircle(r, r, r);
      g.generateTexture(key, r * 2, r * 2);
    };
    make('human', 0x4aa3ff, 14);
    make('zombie', 0x7bbf4a, 14);
    make('bullet', 0xffd23f, 4);
    g.destroy();
  }

  private startWave() {
    this.wave++;
    const count = 3 + this.wave * 2;
    for (let i = 0; i < count; i++) {
      // spawn on a random edge
      const edge = Phaser.Math.Between(0, 3);
      const x = edge === 0 ? 0 : edge === 1 ? 960 : Phaser.Math.Between(0, 960);
      const y = edge === 2 ? 0 : edge === 3 ? 640 : Phaser.Math.Between(0, 640);
      const z = this.zombies.create(x, y, 'zombie') as Phaser.Physics.Arcade.Sprite;
      z.setData('hp', 1 + Math.floor(this.wave / 3));
    }
  }

  private onTagged() {
    if (this.over || this.time.now - this.lastHit < 800) return;
    this.lastHit = this.time.now;
    this.hp--;
    this.player.setTint(0xff5555);
    this.time.delayedCall(150, () => this.player.clearTint());
    if (this.hp <= 0) this.gameOver();
  }

  private gameOver() {
    this.over = true;
    this.hud.setText(`Wave ${this.wave}   HP 0/${PLAYER_MAX_HP}`);
    this.physics.pause();
    this.add
      .text(480, 290, `TAGGED OUT\nYou survived ${this.wave - 1} wave(s)`, {
        fontSize: '36px', color: '#fff', align: 'center',
      })
      .setOrigin(0.5);
    this.add.text(480, 370, 'Press R to restart', { fontSize: '22px', color: '#ffd23f' }).setOrigin(0.5);
    this.input.keyboard!.once('keydown-R', () => this.scene.restart());
  }

  update(time: number) {
    if (this.over) return;

    const dx = Number(this.keys.D.isDown) - Number(this.keys.A.isDown);
    const dy = Number(this.keys.S.isDown) - Number(this.keys.W.isDown);
    const v = new Phaser.Math.Vector2(dx, dy).normalize().scale(PLAYER_SPEED);
    this.player.setVelocity(v.x, v.y);

    // auto-aim ranged attack at the pointer; hold mouse to fire
    const p = this.input.activePointer;
    if (p.isDown && time - this.lastShot > FIRE_COOLDOWN) {
      this.lastShot = time;
      const b = this.bullets.create(this.player.x, this.player.y, 'bullet') as Phaser.Physics.Arcade.Sprite;
      const a = Phaser.Math.Angle.Between(this.player.x, this.player.y, p.worldX, p.worldY);
      b.setVelocity(Math.cos(a) * BULLET_SPEED, Math.sin(a) * BULLET_SPEED);
      this.time.delayedCall(1200, () => b.active && b.destroy());
    }

    this.zombies.getChildren().forEach((obj) => {
      const z = obj as Phaser.Physics.Arcade.Sprite;
      this.physics.moveToObject(z, this.player, ZOMBIE_SPEED + this.wave * 4);
    });

    if (this.zombies.countActive() === 0) this.startWave();

    this.hud.setText(`Wave ${this.wave}   HP ${this.hp}/${PLAYER_MAX_HP}   Zombies ${this.zombies.countActive()}\nWASD move, hold mouse to shoot`);
  }
}
